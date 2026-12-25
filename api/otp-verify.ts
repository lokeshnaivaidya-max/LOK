import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  assertPostRequest,
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  computeSessionBindingHash,
  enforcePersistentRateLimit,
  getClientIpHash,
  getOtpHmacSecret,
  getSupabaseServiceClient,
  hmacSha256Hex,
  recordOperationalSecurityEvent,
  requireMfaAal2IfEnrolled,
  sendRateLimitExceeded,
  verifyActiveAuthenticatedUser,
  verifySupabaseBearerUser,
} from './_lib/securityServer.js';

const otpVerifySchema = z.object({
  challengeId: z.string().uuid(),
  purpose: z.enum(['vault_recovery', 'recovery_key_manage', 'mfa_manage', 'account_delete', 'vault_reset', 'passphrase_rotate']),
  code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
});

export interface OtpVerifyDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  rateLimit?: typeof enforcePersistentRateLimit;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  checkSessionActive?: typeof assertSessionNotRevoked;
  getHmacSecret?: () => string | null;
  generateAuthToken?: () => string;
}

export async function handleOtpVerify(
  req: VercelRequest,
  res: VercelResponse,
  deps: OtpVerifyDeps = {}
): Promise<void> {
  if (!assertPostRequest(req, res, 4096)) return;

  const hmacSecret = (deps.getHmacSecret ?? getOtpHmacSecret)();
  const supabaseAdmin = (deps.getServiceClient ?? getSupabaseServiceClient)();
  if (!hmacSecret || !supabaseAdmin) {
    res.status(503).json({ error: 'Verification service is not configured on this deployment.' });
    return;
  }

  const verifiedUser = await verifyActiveAuthenticatedUser(req, res, supabaseAdmin, {
    verifyUser: deps.verifyUser,
    checkSessionActive: deps.checkSessionActive,
    unauthMessage: 'Authentication required to verify code.',
  });
  if (!verifiedUser) return;

  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification input.' });
    return;
  }

  const mfaOk = await requireMfaAal2IfEnrolled(
    res,
    supabaseAdmin,
    verifiedUser,
    deps.hasMfa,
    'Complete two-factor authenticator verification first.'
  );
  if (!mfaOk) return;

  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  const ipHash = getClientIpHash(req, hmacSecret);

  const userIdHash = hmacSha256Hex(hmacSecret, verifiedUser.id);
  try {
    const [chalLimit, acctLimit, ipLimit] = await Promise.all([
      rateLimitFn(supabaseAdmin, `otp_verify:ch:${parsed.data.challengeId}`, 300, 5),
      rateLimitFn(supabaseAdmin, `otp_verify:user:${verifiedUser.id}`, 300, 5),
      rateLimitFn(supabaseAdmin, `otp_verify:ip:${ipHash}`, 300, 15),
    ]);
    if (!chalLimit.allowed || !acctLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(
        chalLimit.retryAfterSeconds,
        acctLimit.retryAfterSeconds,
        ipLimit.retryAfterSeconds
      );
      await recordOperationalSecurityEvent(supabaseAdmin, {
        eventType: 'rate_limit_exceeded',
        route: '/api/otp-verify',
        ipHash,
        userIdHash,
        detail: 'otp_verify_bucket_exceeded',
      });
      sendRateLimitExceeded(res, retryAfter, 'Too many verification attempts. Request a new code.');
      return;
    }
  } catch {
    res.status(503).json({ error: 'Rate limiting service unavailable.' });
    return;
  }

  const otpHmac = hmacSha256Hex(
    hmacSecret,
    `${verifiedUser.id}:${parsed.data.purpose}:${parsed.data.code}`
  );
  const sessionBindingHash = computeSessionBindingHash(verifiedUser);
  const rawAuthToken = (
    deps.generateAuthToken ?? (() => crypto.randomBytes(32).toString('base64url'))
  )();
  const authTokenHmac = hmacSha256Hex(hmacSecret, rawAuthToken);

  const { data: verifyData, error: verifyErr } = await supabaseAdmin.rpc(
    'verify_and_consume_otp_challenge',
    {
      p_challenge_id: parsed.data.challengeId,
      p_user_id: verifiedUser.id,
      p_purpose: parsed.data.purpose,
      p_otp_hmac: otpHmac,
      p_session_binding_hash: sessionBindingHash,
      p_auth_token_hmac: authTokenHmac,
      p_auth_ttl_seconds: 600,
    }
  );

  if (verifyErr) {
    res.status(500).json({ error: 'Unable to verify code at this time.' });
    return;
  }

  const row = Array.isArray(verifyData) ? verifyData[0] : verifyData;
  if (!row || !row.verified) {
    const code = String(row?.error_code || 'verification_failed');
    const messageByCode: Record<string, string> = {
      challenge_not_found: 'Verification challenge not found for your account.',
      already_used: 'This verification code has already been used.',
      challenge_superseded: 'This code was replaced by a newer code.',
      expired: 'Verification code expired. Request a new 6-digit code.',
      session_mismatch: 'Session context changed. Request a new code in your current session.',
      max_attempts_exceeded: 'Maximum verification attempts exceeded. Request a new code.',
      invalid_code:
        row?.remaining_attempts > 0
          ? `Incorrect code. ${row.remaining_attempts} attempt(s) remaining.`
          : 'Maximum verification attempts exceeded. Request a new code.',
    };

    await recordOperationalSecurityEvent(supabaseAdmin, {
      eventType: 'otp_verification_failed',
      route: '/api/otp-verify',
      ipHash,
      userIdHash,
      detail: code,
    });

    if (code === 'max_attempts_exceeded') {
      sendRateLimitExceeded(res, 300, messageByCode[code] || 'Maximum verification attempts exceeded.', {
        ok: false,
        code,
        remainingAttempts: Number(row?.remaining_attempts ?? 0),
      });
      return;
    }

    res.status(400).json({
      ok: false,
      code,
      remainingAttempts: Number(row?.remaining_attempts ?? 0),
      error: messageByCode[code] || 'Verification failed.',
    });
    return;
  }

  res.status(200).json({
    ok: true,
    purpose: parsed.data.purpose,
    authorizationToken: rawAuthToken,
    expiresAt: row.auth_expires_at,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleOtpVerify(req, res);
}
