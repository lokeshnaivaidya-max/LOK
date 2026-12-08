import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  computeSessionBindingHash,
  enforcePersistentRateLimit,
  getClientIpHash,
  getOtpHmacSecret,
  getSupabaseServiceClient,
  hmacSha256Hex,
  isPayloadWithinLimit,
  validateRequestOrigin,
  verifySupabaseBearerUser,
} from './_lib/securityServer';

const otpVerifySchema = z.object({
  challengeId: z.string().uuid(),
  purpose: z.enum(['vault_recovery', 'recovery_key_manage', 'mfa_manage', 'account_delete']),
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
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isPayloadWithinLimit(req, 4096)) {
    res.status(413).json({ error: 'Request payload too large.' });
    return;
  }

  if (!validateRequestOrigin(req)) {
    res.status(403).json({ error: 'Untrusted request origin.' });
    return;
  }

  const hmacSecret = (deps.getHmacSecret ?? getOtpHmacSecret)();
  const supabaseAdmin = (deps.getServiceClient ?? getSupabaseServiceClient)();
  if (!hmacSecret || !supabaseAdmin) {
    res.status(503).json({ error: 'Verification service is not configured on this deployment.' });
    return;
  }

  const verifiedUser = await (deps.verifyUser ?? verifySupabaseBearerUser)(
    req.headers.authorization
  );
  if (!verifiedUser) {
    res.status(401).json({ error: 'Authentication required to verify code.' });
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

  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification input.' });
    return;
  }

  const mfaEnrolled = await (deps.hasMfa ?? checkUserHasVerifiedMfa)(
    supabaseAdmin,
    verifiedUser.id
  );
  if (mfaEnrolled && verifiedUser.aal !== 'aal2') {
    res.status(403).json({
      code: 'mfa_required',
      error: 'Complete two-factor authenticator verification first.',
    });
    return;
  }

  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  const ipHash = getClientIpHash(req, hmacSecret);

  try {
    const [chalLimit, ipLimit] = await Promise.all([
      rateLimitFn(supabaseAdmin, `otp_verify:ch:${parsed.data.challengeId}`, 300, 10),
      rateLimitFn(supabaseAdmin, `otp_verify:ip:${ipHash}`, 300, 20),
    ]);
    if (!chalLimit.allowed || !ipLimit.allowed) {
      res.status(429).json({ error: 'Too many verification attempts. Request a new code.' });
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

    const status = code === 'max_attempts_exceeded' ? 429 : 400;
    res.status(status).json({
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
