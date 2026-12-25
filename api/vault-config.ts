import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { ServerSecurityEmailEventKey } from '../src/lib/email/templates.js';
import {
  assertPostRequest,
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  dispatchLokEmailViaSmtp,
  enforcePersistentRateLimit,
  getClientIpHash,
  getRuntimeRateSalt,
  getOtpHmacSecret,
  computeSessionBindingHash,
  getSupabaseServiceClient,
  hmacSha256Hex,
  mapRpcVaultConfigRow,
  recordOperationalSecurityEvent,
  requireMfaAal2IfEnrolled,
  sendRateLimitExceeded,
  sendSecurityEventEmailBestEffort,
  verifyActiveAuthenticatedUser,
  verifySupabaseBearerUser,
} from './_lib/securityServer.js';

const passphraseRotateSchema = z.object({
  action: z.literal('passphrase_rotate'),
  authorizationToken: z.string().min(32).max(256),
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
  authorizationToken: z.string().min(32).max(256),
  expectedUpdatedAt: z.string().min(10).max(64).optional(),
  recoveryWrappedVek: z.string().min(24).max(1024),
  recoveryWrapIv: z.string().min(12).max(128),
  recoveryKdfSalt: z.string().min(16).max(256),
  recoveryKeyFingerprint: z.string().min(8).max(64),
  recoveryKeyVersion: z.number().int().min(1).max(10).default(1),
});

const recoveryKeyRevokeSchema = z.object({
  action: z.literal('recovery_key_revoke'),
  authorizationToken: z.string().min(32).max(256),
  expectedUpdatedAt: z.string().min(10).max(64).optional(),
});

const vaultResetSchema = z.object({
  action: z.literal('vault_reset'),
  authorizationToken: z.string().min(32).max(256),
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
  getHmacSecret?: typeof getOtpHmacSecret;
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
  if (!assertPostRequest(req, res, 8192)) return;

  const supabaseAdmin = (deps.getServiceClient ?? getSupabaseServiceClient)();
  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Vault configuration service is unavailable on this deployment.' });
    return;
  }

  const verifiedUser = await verifyActiveAuthenticatedUser(req, res, supabaseAdmin, {
    verifyUser: deps.verifyUser,
    checkSessionActive: deps.checkSessionActive,
  });
  if (!verifiedUser) return;

  const parsed = vaultConfigMutationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid vault configuration mutation payload.',
    });
    return;
  }

  const mfaOk = await requireMfaAal2IfEnrolled(res, supabaseAdmin, verifiedUser, deps.hasMfa);
  if (!mfaOk) return;

  const rateSalt = getRuntimeRateSalt();
  const ipHash = getClientIpHash(req, rateSalt);
  const userIdHash = hmacSha256Hex(rateSalt, verifiedUser.id);
  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  try {
    const [acctRate, ipRate] = await Promise.all([
      rateLimitFn(supabaseAdmin, `vault_cfg:user:${verifiedUser.id}`, 900, 10),
      rateLimitFn(supabaseAdmin, `vault_cfg:ip:${ipHash}`, 900, 25),
    ]);
    if (!acctRate.allowed || !ipRate.allowed) {
      const retryAfter = Math.max(acctRate.retryAfterSeconds, ipRate.retryAfterSeconds);
      await recordOperationalSecurityEvent(supabaseAdmin, {
        eventType: 'rate_limit_exceeded',
        route: '/api/vault-config',
        ipHash,
        userIdHash,
        detail: parsed.data.action,
      });
      sendRateLimitExceeded(res, retryAfter, 'Too many vault configuration requests. Wait and try again.');
      return;
    }
  } catch {
    res.status(503).json({ error: 'Rate limiting service unavailable.' });
    return;
  }

  const hmacSecret = (deps.getHmacSecret ?? getOtpHmacSecret)();
  if (!hmacSecret) {
    res.status(503).json({ error: 'Fresh authorization service unavailable.' });
    return;
  }
  const purpose = parsed.data.action === 'vault_reset' ? 'vault_reset'
    : parsed.data.action === 'passphrase_rotate' ? 'passphrase_rotate' : 'recovery_key_manage';
  const { data: consumed, error: consumeErr } = await supabaseAdmin.rpc('consume_action_authorization', {
    p_user_id: verifiedUser.id,
    p_purpose: purpose,
    p_token_hmac: hmacSha256Hex(hmacSecret, parsed.data.authorizationToken),
    p_session_binding_hash: computeSessionBindingHash(verifiedUser),
  });
  if (consumeErr || consumed !== true) {
    res.status(403).json({ error: 'Email verification authorization is invalid, expired or already used. Request a fresh code.' });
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

    const emailSent = shouldSendEmail
      ? await sendSecurityEventEmailBestEffort(deps.dispatchEmail, 'vault_reset', verifiedUser, true)
      : false;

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

  const emailSent =
    shouldSendEmail && emailKey
      ? await sendSecurityEventEmailBestEffort(deps.dispatchEmail, emailKey, verifiedUser)
      : false;

  res.status(200).json({
    ok: true,
    config: savedConfig,
    emailSent,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleVaultConfigMutation(req, res);
}
