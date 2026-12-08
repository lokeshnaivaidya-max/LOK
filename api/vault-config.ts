import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  SERVER_SECURITY_EVENT_CATALOG,
  type ServerSecurityEmailEventKey,
} from '../src/lib/email/templates';
import {
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  dispatchLokEmailViaSmtp,
  enforcePersistentRateLimit,
  getClientIpHash,
  getRuntimeRateSalt,
  getSupabaseServiceClient,
  isPayloadWithinLimit,
  mapRpcVaultConfigRow,
  validateRequestOrigin,
  verifySupabaseBearerUser,
} from './_lib/securityServer';

const passphraseRotateSchema = z.object({
  action: z.literal('passphrase_rotate'),
  expectedUpdatedAt: z.string().min(10).max(64).optional(),
  kdfAlgorithm: z.literal('PBKDF2-SHA256'),
  kdfIterations: z.number().int().min(300_000).max(5_000_000),
  kdfSalt: z.string().min(16).max(256),
  wrappedVek: z.string().min(24).max(1024),
  wrapIv: z.string().min(12).max(128),
  encryptionVersion: z.number().int().min(1).max(10).default(1),
});

const recoveryKeyUpsertSchema = z.object({
  action: z.enum(['recovery_key_enroll', 'recovery_key_rotate']),
  expectedUpdatedAt: z.string().min(10).max(64).optional(),
  recoveryWrappedVek: z.string().min(24).max(1024),
  recoveryWrapIv: z.string().min(12).max(128),
  recoveryKdfSalt: z.string().min(16).max(256),
  recoveryKeyFingerprint: z.string().min(8).max(64),
  recoveryKeyVersion: z.number().int().min(1).max(10).default(1),
});

const recoveryKeyRevokeSchema = z.object({
  action: z.literal('recovery_key_revoke'),
  expectedUpdatedAt: z.string().min(10).max(64).optional(),
});

const vaultResetSchema = z.object({
  action: z.literal('vault_reset'),
  confirmationPhrase: z.enum(['RESET MY VAULT', 'DELETE MY VAULT']),
});

const vaultConfigMutationSchema = z.discriminatedUnion('action', [
  passphraseRotateSchema,
  recoveryKeyUpsertSchema,
  recoveryKeyRevokeSchema,
  vaultResetSchema,
]);

export interface VaultConfigDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  dispatchEmail?: typeof dispatchLokEmailViaSmtp;
  rateLimit?: typeof enforcePersistentRateLimit;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  checkSessionActive?: typeof assertSessionNotRevoked;
}

export async function handleVaultConfigMutation(
  req: VercelRequest,
  res: VercelResponse,
  deps: VaultConfigDeps = {}
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isPayloadWithinLimit(req, 8192)) {
    res.status(413).json({ error: 'Request payload too large.' });
    return;
  }

  if (!validateRequestOrigin(req)) {
    res.status(403).json({ error: 'Untrusted request origin.' });
    return;
  }

  const supabaseAdmin = (deps.getServiceClient ?? getSupabaseServiceClient)();
  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Vault configuration service is unavailable on this deployment.' });
    return;
  }

  const verifiedUser = await (deps.verifyUser ?? verifySupabaseBearerUser)(
    req.headers.authorization
  );
  if (!verifiedUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const sessionActive = await (deps.checkSessionActive ?? assertSessionNotRevoked)(
    supabaseAdmin,
    verifiedUser
  );
  if (!sessionActive) {
    res.status(401).json({
      code: 'session_revoked',
      error: 'Your current session has been revoked. Sign in again.',
    });
    return;
  }

  const parsed = vaultConfigMutationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid vault configuration mutation payload.',
    });
    return;
  }

  const mfaEnrolled = await (deps.hasMfa ?? checkUserHasVerifiedMfa)(
    supabaseAdmin,
    verifiedUser.id
  );
  if (mfaEnrolled && verifiedUser.aal !== 'aal2') {
    res.status(403).json({
      code: 'mfa_required',
      error: 'Two-factor verification required.',
    });
    return;
  }

  const ipHash = getClientIpHash(req, getRuntimeRateSalt());
  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  try {
    const [acctRate, ipRate] = await Promise.all([
      rateLimitFn(supabaseAdmin, `vault_cfg:user:${verifiedUser.id}`, 900, 20),
      rateLimitFn(supabaseAdmin, `vault_cfg:ip:${ipHash}`, 900, 40),
    ]);
    if (!acctRate.allowed || !ipRate.allowed) {
      res.status(429).json({ error: 'Too many vault configuration requests. Wait and try again.' });
      return;
    }
  } catch {
    res.status(503).json({ error: 'Rate limiting service unavailable.' });
    return;
  }

  const { data: prefs } = await supabaseAdmin
    .from('user_preferences')
    .select('email_security_alerts')
    .eq('user_id', verifiedUser.id)
    .maybeSingle();

  const shouldSendEmail = prefs?.email_security_alerts !== false;

  if (parsed.data.action === 'vault_reset') {
    const { data: resetOk, error: resetErr } = await supabaseAdmin.rpc(
      'reset_user_vault_atomic',
      { p_user_id: verifiedUser.id }
    );
    if (resetErr || !resetOk) {
      res.status(500).json({ error: 'Unable to reset encrypted vault atomically.' });
      return;
    }

    let emailSent = false;
    if (shouldSendEmail) {
      try {
        const spec = SERVER_SECURITY_EVENT_CATALOG.vault_reset;
        await (deps.dispatchEmail ?? dispatchLokEmailViaSmtp)({
          template: spec.template,
          recipientEmail: verifiedUser.email,
          recipientName: verifiedUser.name,
          alertAction: spec.alertAction,
          noticeHeading: spec.noticeHeading,
          noticeBody: spec.noticeBody,
        });
        emailSent = true;
      } catch {
        emailSent = false;
      }
    }

    res.status(200).json({ ok: true, vaultReset: true, emailSent });
    return;
  }

  const payload = parsed.data;
  const rpcArgs: Record<string, unknown> = {
    p_user_id: verifiedUser.id,
    p_action: payload.action,
    p_expected_updated_at: payload.expectedUpdatedAt ?? null,
    p_kdf_algorithm: payload.action === 'passphrase_rotate' ? payload.kdfAlgorithm : null,
    p_kdf_iterations: payload.action === 'passphrase_rotate' ? payload.kdfIterations : null,
    p_kdf_salt: payload.action === 'passphrase_rotate' ? payload.kdfSalt : null,
    p_wrapped_vek: payload.action === 'passphrase_rotate' ? payload.wrappedVek : null,
    p_wrap_iv: payload.action === 'passphrase_rotate' ? payload.wrapIv : null,
    p_encryption_version: payload.action === 'passphrase_rotate' ? payload.encryptionVersion : null,
    p_recovery_wrapped_vek:
      payload.action === 'recovery_key_enroll' || payload.action === 'recovery_key_rotate'
        ? payload.recoveryWrappedVek
        : null,
    p_recovery_wrap_iv:
      payload.action === 'recovery_key_enroll' || payload.action === 'recovery_key_rotate'
        ? payload.recoveryWrapIv
        : null,
    p_recovery_kdf_salt:
      payload.action === 'recovery_key_enroll' || payload.action === 'recovery_key_rotate'
        ? payload.recoveryKdfSalt
        : null,
    p_recovery_key_fingerprint:
      payload.action === 'recovery_key_enroll' || payload.action === 'recovery_key_rotate'
        ? payload.recoveryKeyFingerprint
        : null,
    p_recovery_key_version:
      payload.action === 'recovery_key_enroll' || payload.action === 'recovery_key_rotate'
        ? payload.recoveryKeyVersion
        : null,
  };

  const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc(
    'update_vault_config_server',
    rpcArgs
  );
  if (rpcErr) {
    res.status(500).json({ error: 'Unable to update vault configuration.' });
    return;
  }

  const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as Record<string, unknown> | undefined;
  if (!row || !row.ok) {
    const errCode = String(row?.error_code || 'update_failed');
    if (errCode === 'vault_config_conflict') {
      res.status(409).json({
        code: 'vault_config_conflict',
        error: 'Vault configuration was modified concurrently. Refresh and try again.',
      });
      return;
    }
    if (errCode === 'vault_not_found') {
      res.status(404).json({ code: 'vault_not_found', error: 'Vault configuration not found.' });
      return;
    }
    res.status(400).json({ code: errCode, error: 'Invalid vault configuration update.' });
    return;
  }

  const savedConfig = mapRpcVaultConfigRow(row);
  const recordedEvent = String(row.recorded_event_type || '');
  const emailEventKeyMap: Record<string, ServerSecurityEmailEventKey> = {
    passphrase_rotated: 'passphrase_changed',
    recovery_key_created: 'recovery_key_created',
    recovery_key_rotated: 'recovery_key_rotated',
    recovery_key_revoked: 'recovery_key_revoked',
  };
  const emailKey = emailEventKeyMap[recordedEvent];

  let emailSent = false;
  if (shouldSendEmail && emailKey) {
    try {
      const spec = SERVER_SECURITY_EVENT_CATALOG[emailKey];
      await (deps.dispatchEmail ?? dispatchLokEmailViaSmtp)({
        template: spec.template,
        recipientEmail: verifiedUser.email,
        recipientName: verifiedUser.name,
        alertAction: spec.alertAction,
      });
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }

  res.status(200).json({
    ok: true,
    config: savedConfig,
    emailSent,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleVaultConfigMutation(req, res);
}
