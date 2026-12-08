import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { SERVER_SECURITY_EVENT_CATALOG } from '../src/lib/email/templates';
import {
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  computeSessionBindingHash,
  dispatchLokEmailViaSmtp,
  enforcePersistentRateLimit,
  getClientIpHash,
  getOtpHmacSecret,
  getSupabaseServiceClient,
  hmacSha256Hex,
  isPayloadWithinLimit,
  validateRequestOrigin,
  verifySupabaseBearerUser,
} from './_lib/securityServer';

const deleteAccountSchema = z.object({
  authorizationToken: z.string().min(16).max(256),
  confirmationPhrase: z.literal('DELETE MY ACCOUNT'),
});

export interface DeleteAccountDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  dispatchEmail?: typeof dispatchLokEmailViaSmtp;
  rateLimit?: typeof enforcePersistentRateLimit;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  checkSessionActive?: typeof assertSessionNotRevoked;
  getHmacSecret?: () => string | null;
}

export async function handleDeleteAccount(
  req: VercelRequest,
  res: VercelResponse,
  deps: DeleteAccountDeps = {}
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
    res.status(503).json({ error: 'Account deletion service is not configured.' });
    return;
  }

  const verifiedUser = await (deps.verifyUser ?? verifySupabaseBearerUser)(
    req.headers.authorization
  );
  if (!verifiedUser) {
    res.status(401).json({ error: 'Authentication required before deleting your account.' });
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

  const parsed = deleteAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Explicit confirmation phrase DELETE MY ACCOUNT and OTP authorization are required.',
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
      error: 'Complete two-factor authenticator verification before deleting your account.',
    });
    return;
  }

  const ipHash = getClientIpHash(req, hmacSecret);
  try {
    const rate = await (deps.rateLimit ?? enforcePersistentRateLimit)(
      supabaseAdmin,
      `del_acct:ip:${ipHash}`,
      900,
      5
    );
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many account deletion requests.' });
      return;
    }
  } catch {
    res.status(503).json({ error: 'Rate limiting service unavailable.' });
    return;
  }

  const sessionBindingHash = computeSessionBindingHash(verifiedUser);
  const tokenHmac = hmacSha256Hex(hmacSecret, parsed.data.authorizationToken);

  const { data: consumed, error: consumeErr } = await supabaseAdmin.rpc(
    'consume_action_authorization',
    {
      p_user_id: verifiedUser.id,
      p_purpose: 'account_delete',
      p_token_hmac: tokenHmac,
      p_session_binding_hash: sessionBindingHash,
    }
  );

  if (consumeErr || !consumed) {
    res.status(403).json({
      error: 'Email verification authorization is invalid, expired, or already used.',
    });
    return;
  }

  // Capture verified email strictly BEFORE deleting Auth user & profile records
  const recipientEmail = verifiedUser.email;
  const recipientName = verifiedUser.name;

  // Idempotent deletion of all user application rows
  const userOwnedTables = [
    'vault_items',
    'vault_collections',
    'vault_configs',
    'user_preferences',
    'security_events',
    'user_sessions',
    'action_authorizations',
    'otp_challenges',
    'email_dispatch_log',
  ] as const;

  for (const table of userOwnedTables) {
    const { error } = await supabaseAdmin.from(table).delete().eq('user_id', verifiedUser.id);
    if (error) {
      res.status(500).json({ error: `Failed to purge user records from ${table}.` });
      return;
    }
  }

  const { error: profileErr } = await supabaseAdmin
    .from('user_profiles')
    .delete()
    .eq('id', verifiedUser.id);
  if (profileErr) {
    res.status(500).json({ error: 'Failed to delete user profile.' });
    return;
  }

  const { error: deleteUserErr } = await supabaseAdmin.auth.admin.deleteUser(verifiedUser.id);
  if (deleteUserErr) {
    res.status(500).json({ error: 'Failed to permanently delete authentication account.' });
    return;
  }

  let emailSent = false;
  try {
    const spec = SERVER_SECURITY_EVENT_CATALOG.account_deleted;
    await (deps.dispatchEmail ?? dispatchLokEmailViaSmtp)({
      template: spec.template,
      recipientEmail,
      recipientName,
      noticeHeading: spec.noticeHeading,
      noticeBody: spec.noticeBody,
    });
    emailSent = true;
  } catch {
    emailSent = false;
  }

  res.status(200).json({
    ok: true,
    accountDeleted: true,
    emailSent,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleDeleteAccount(req, res);
}
