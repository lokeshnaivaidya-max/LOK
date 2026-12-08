import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  computeSessionBindingHash,
  dispatchLokEmailViaSmtp,
  enforcePersistentRateLimit,
  generateSixDigitOtp,
  getClientIpHash,
  getOtpHmacSecret,
  getSupabaseServiceClient,
  hmacSha256Hex,
  isPayloadWithinLimit,
  validateRequestOrigin,
  verifySupabaseBearerUser,
} from './_lib/securityServer';

const otpRequestSchema = z.object({
  purpose: z.enum(['vault_recovery', 'recovery_key_manage', 'mfa_manage', 'account_delete']),
});

const PURPOSE_LABELS: Record<z.infer<typeof otpRequestSchema>['purpose'], string> = {
  vault_recovery: 'Authorize vault passphrase recovery (requires your Personal Recovery Key)',
  recovery_key_manage: 'Authorize Personal Recovery Key update',
  mfa_manage: 'Authorize two-factor authentication management',
  account_delete: 'Authorize permanent LOK account deletion',
};

export interface OtpRequestDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  dispatchEmail?: typeof dispatchLokEmailViaSmtp;
  rateLimit?: typeof enforcePersistentRateLimit;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  checkSessionActive?: typeof assertSessionNotRevoked;
  generateOtp?: () => string;
  getHmacSecret?: () => string | null;
}

export async function handleOtpRequest(
  req: VercelRequest,
  res: VercelResponse,
  deps: OtpRequestDeps = {}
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
    res.status(401).json({ error: 'Authentication required before requesting a verification code.' });
    return;
  }

  if (!verifiedUser.emailConfirmed) {
    res.status(403).json({ error: 'A verified account email address is required.' });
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

  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification purpose.' });
    return;
  }

  // Enforce MFA AAL2 before issuing OTP when user has verified TOTP enrolled
  const mfaEnrolled = await (deps.hasMfa ?? checkUserHasVerifiedMfa)(
    supabaseAdmin,
    verifiedUser.id
  );
  if (mfaEnrolled && verifiedUser.aal !== 'aal2') {
    res.status(403).json({
      code: 'mfa_required',
      error: 'Complete two-factor authenticator verification before requesting an email code.',
    });
    return;
  }

  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  const ipHash = getClientIpHash(req, hmacSecret);
  const recipientHash = hmacSha256Hex(hmacSecret, verifiedUser.email.toLowerCase());

  try {
    const [acctLimit, recipLimit, ipLimit] = await Promise.all([
      rateLimitFn(supabaseAdmin, `otp_req:user:${verifiedUser.id}`, 900, 5),
      rateLimitFn(supabaseAdmin, `otp_req:recip:${recipientHash}`, 900, 5),
      rateLimitFn(supabaseAdmin, `otp_req:ip:${ipHash}`, 900, 12),
    ]);

    if (!acctLimit.allowed || !recipLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(
        acctLimit.retryAfterSeconds,
        recipLimit.retryAfterSeconds,
        ipLimit.retryAfterSeconds
      );
      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({
        error: `Too many verification code requests. Wait ${retryAfter} seconds and try again.`,
        retryAfterSeconds: retryAfter,
      });
      return;
    }
  } catch {
    res.status(503).json({ error: 'Rate limiting service unavailable.' });
    return;
  }

  const otpCode = (deps.generateOtp ?? generateSixDigitOtp)();
  const purpose = parsed.data.purpose;
  const otpHmac = hmacSha256Hex(hmacSecret, `${verifiedUser.id}:${purpose}:${otpCode}`);
  const sessionBindingHash = computeSessionBindingHash(verifiedUser);

  const { data: issueData, error: issueErr } = await supabaseAdmin.rpc('issue_otp_challenge', {
    p_user_id: verifiedUser.id,
    p_recipient_email: verifiedUser.email,
    p_purpose: purpose,
    p_otp_hmac: otpHmac,
    p_session_binding_hash: sessionBindingHash,
    p_ttl_seconds: 300, // 5 minutes
    p_cooldown_seconds: 60,
    p_max_attempts: 5,
  });

  if (issueErr) {
    res.status(500).json({ error: 'Unable to create verification challenge.' });
    return;
  }

  const row = Array.isArray(issueData) ? issueData[0] : issueData;
  if (!row) {
    res.status(500).json({ error: 'Verification challenge initialization returned empty result.' });
    return;
  }

  if (row.cooldown_remaining_seconds && row.cooldown_remaining_seconds > 0) {
    res.setHeader('Retry-After', String(row.cooldown_remaining_seconds));
    res.status(429).json({
      error: `Please wait ${row.cooldown_remaining_seconds} seconds before requesting a new code.`,
      retryAfterSeconds: row.cooldown_remaining_seconds,
    });
    return;
  }

  try {
    await (deps.dispatchEmail ?? dispatchLokEmailViaSmtp)({
      template: 'recovery_otp',
      recipientEmail: verifiedUser.email,
      recipientName: verifiedUser.name,
      otpCode,
      otpPurposeLabel: PURPOSE_LABELS[purpose],
      expiresInMinutes: 5,
    });

    res.status(200).json({
      ok: true,
      challengeId: row.challenge_id,
      expiresAt: row.expires_at,
      expiresInMinutes: 5,
      cooldownSeconds: 60,
    });
  } catch {
    // Invalidate unsent challenge immediately so delivery errors never block legitimate retries
    await supabaseAdmin
      .from('otp_challenges')
      .update({ invalidated_at: new Date().toISOString() })
      .eq('id', row.challenge_id);
    res.status(503).json({
      error: 'Unable to deliver verification email. Confirm SMTP settings and try again.',
    });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleOtpRequest(req, res);
}
