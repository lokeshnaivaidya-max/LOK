import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  assertPostRequest,
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  computeSessionBindingHash,
  dispatchLokEmailViaSmtp,
  enforcePersistentRateLimit,
  getClientIpHash,
  getOtpHmacSecret,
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

const recoveryCompleteSchema = z.object({
  authorizationToken: z.string().min(16).max(256),
  currentSessionKeyHash: z.string().length(64).optional(),
  expectedUpdatedAt: z.string().min(10).max(64).optional(),
  kdfAlgorithm: z.literal('PBKDF2-SHA256'),
  kdfIterations: z.number().int().min(300_000).max(5_000_000),
  kdfSalt: z.string().min(16).max(256),
  wrappedVek: z.string().min(24).max(1024),
  wrapIv: z.string().min(12).max(128),
  encryptionVersion: z.number().int().min(1).max(10).default(1),
});

export interface RecoveryCompleteDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  dispatchEmail?: typeof dispatchLokEmailViaSmtp;
  rateLimit?: typeof enforcePersistentRateLimit;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  checkSessionActive?: typeof assertSessionNotRevoked;
  getHmacSecret?: () => string | null;
}

export async function handleRecoveryComplete(
  req: VercelRequest,
  res: VercelResponse,
  deps: RecoveryCompleteDeps = {}
): Promise<void> {
  if (!assertPostRequest(req, res, 8192)) return;

  const hmacSecret = (deps.getHmacSecret ?? getOtpHmacSecret)();
  const supabaseAdmin = (deps.getServiceClient ?? getSupabaseServiceClient)();
  if (!hmacSecret || !supabaseAdmin) {
    res.status(503).json({ error: 'Recovery finalization service is not configured.' });
    return;
  }

  const verifiedUser = await verifyActiveAuthenticatedUser(req, res, supabaseAdmin, {
    verifyUser: deps.verifyUser,
    checkSessionActive: deps.checkSessionActive,
    sessionRevokedMessage: 'Your session has been revoked. Sign in again to continue.',
  });
  if (!verifiedUser) return;

  const parsed = recoveryCompleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Valid recovery token and encrypted key wrap payload are required.',
    });
    return;
  }

  const mfaOk = await requireMfaAal2IfEnrolled(res, supabaseAdmin, verifiedUser, deps.hasMfa);
  if (!mfaOk) return;

  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  const ipHash = getClientIpHash(req, hmacSecret);
  const userIdHash = hmacSha256Hex(hmacSecret, verifiedUser.id);
  try {
    const [acctRate, ipRate] = await Promise.all([
      rateLimitFn(supabaseAdmin, `rec_comp:user:${verifiedUser.id}`, 3600, 5),
      rateLimitFn(supabaseAdmin, `rec_comp:ip:${ipHash}`, 3600, 15),
    ]);
    if (!acctRate.allowed || !ipRate.allowed) {
      const retryAfter = Math.max(acctRate.retryAfterSeconds, ipRate.retryAfterSeconds);
      await recordOperationalSecurityEvent(supabaseAdmin, {
        eventType: 'rate_limit_exceeded',
        route: '/api/recovery-complete',
        ipHash,
        userIdHash,
        detail: 'recovery_complete_bucket_exceeded',
      });
      sendRateLimitExceeded(res, retryAfter, 'Too many recovery attempts. Wait and try again.');
      return;
    }
  } catch {
    res.status(503).json({ error: 'Rate limiting service unavailable.' });
    return;
  }

  const sessionBindingHash = computeSessionBindingHash(verifiedUser);
  if (
    parsed.data.currentSessionKeyHash &&
    verifiedUser.sessionId &&
    parsed.data.currentSessionKeyHash !== sessionBindingHash
  ) {
    res.status(403).json({ error: 'Session binding mismatch.' });
    return;
  }

  const keepSessionHash = parsed.data.currentSessionKeyHash || sessionBindingHash;
  const tokenHmac = hmacSha256Hex(hmacSecret, parsed.data.authorizationToken);

  const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc(
    'complete_vault_recovery_atomic',
    {
      p_user_id: verifiedUser.id,
      p_token_hmac: tokenHmac,
      p_session_binding_hash: sessionBindingHash,
      p_keep_session_key_hash: keepSessionHash,
      p_kdf_algorithm: parsed.data.kdfAlgorithm,
      p_kdf_iterations: parsed.data.kdfIterations,
      p_kdf_salt: parsed.data.kdfSalt,
      p_wrapped_vek: parsed.data.wrappedVek,
      p_wrap_iv: parsed.data.wrapIv,
      p_encryption_version: parsed.data.encryptionVersion,
      p_expected_updated_at: parsed.data.expectedUpdatedAt ?? null,
    }
  );

  if (rpcErr) {
    res.status(500).json({ error: 'Unable to finalize vault recovery atomically.' });
    return;
  }

  const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as Record<string, unknown> | undefined;
  if (!row || !row.ok) {
    const errCode = String(row?.error_code || 'invalid_authorization');
    if (errCode === 'session_revoked') {
      res.status(401).json({
        code: 'session_revoked',
        error: 'Your session has been revoked. Sign in again.',
      });
      return;
    }
    if (errCode === 'vault_config_conflict') {
      res.status(409).json({
        code: 'vault_config_conflict',
        error: 'Your vault configuration changed concurrently. Reload and retry recovery.',
      });
      return;
    }
    if (errCode === 'recovery_not_configured' || errCode === 'vault_not_found') {
      res.status(403).json({
        code: errCode,
        error: 'Personal Recovery Key is not configured for this vault.',
      });
      return;
    }
    await recordOperationalSecurityEvent(supabaseAdmin, {
      eventType: 'authorization_rejected',
      route: '/api/recovery-complete',
      ipHash,
      userIdHash,
      detail: errCode,
    });
    res.status(403).json({
      code: 'invalid_authorization',
      error: 'Recovery authorization token is missing, expired, or already used.',
    });
    return;
  }

  const revokedCount = Number(row.revoked_sessions_count ?? 0);
  const savedConfig = mapRpcVaultConfigRow(row);

  // Upstream Supabase session sign-out for other devices (non-fatal since DB sessions are already revoked)
  let upstreamRevoked = false;
  try {
    const { error: signOutErr } = await supabaseAdmin.auth.admin.signOut(
      verifiedUser.bearerToken,
      'others'
    );
    upstreamRevoked = !signOutErr;
  } catch {
    upstreamRevoked = false;
  }

  // Send recovery notification ONLY after atomic commit succeeds
  const emailSent = await sendSecurityEventEmailBestEffort(
    deps.dispatchEmail,
    'passphrase_recovered',
    verifiedUser
  );

  await recordOperationalSecurityEvent(supabaseAdmin, {
    eventType: 'vault_recovery_completed',
    route: '/api/recovery-complete',
    ipHash,
    userIdHash,
    detail: `revoked_sessions:${revokedCount}`,
  });

  res.status(200).json({
    ok: true,
    config: savedConfig,
    otherSessionsRevoked: revokedCount > 0,
    otherSessionsRevokedCount: revokedCount,
    upstreamSessionsRevoked: upstreamRevoked,
    emailSent,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleRecoveryComplete(req, res);
}
