import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { SERVER_SECURITY_EVENT_CATALOG } from '../src/lib/email/templates';
import {
  checkUserHasVerifiedMfa,
  computeSessionBindingHash,
  dispatchLokEmailViaSmtp,
  getOtpHmacSecret,
  getSupabaseServiceClient,
  hmacSha256Hex,
  isPayloadWithinLimit,
  sha256Hex,
  validateRequestOrigin,
  verifySupabaseBearerUser,
} from './_lib/securityServer';

const recoveryCompleteSchema = z.object({
  authorizationToken: z.string().min(16).max(256),
  currentSessionKeyHash: z.string().length(64).optional(),
});

export interface RecoveryCompleteDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  dispatchEmail?: typeof dispatchLokEmailViaSmtp;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  getHmacSecret?: () => string | null;
}

export async function handleRecoveryComplete(
  req: VercelRequest,
  res: VercelResponse,
  deps: RecoveryCompleteDeps = {}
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
    res.status(503).json({ error: 'Recovery finalization service is not configured.' });
    return;
  }

  const verifiedUser = await (deps.verifyUser ?? verifySupabaseBearerUser)(
    req.headers.authorization
  );
  if (!verifiedUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const parsed = recoveryCompleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid recovery authorization token is required.' });
    return;
  }

  const mfaEnrolled = await (deps.hasMfa ?? checkUserHasVerifiedMfa)(
    supabaseAdmin,
    verifiedUser.id
  );
  if (mfaEnrolled && verifiedUser.aal !== 'aal2') {
    res.status(403).json({ error: 'Two-factor verification required.' });
    return;
  }

  const sessionBindingHash = computeSessionBindingHash(verifiedUser);
  const tokenHmac = hmacSha256Hex(hmacSecret, parsed.data.authorizationToken);

  const { data: consumed, error: consumeErr } = await supabaseAdmin.rpc(
    'consume_action_authorization',
    {
      p_user_id: verifiedUser.id,
      p_purpose: 'vault_recovery',
      p_token_hmac: tokenHmac,
      p_session_binding_hash: sessionBindingHash,
    }
  );

  if (consumeErr || !consumed) {
    res.status(403).json({
      error: 'Recovery authorization token is missing, expired, or already used.',
    });
    return;
  }

  // Revoke other recorded application sessions
  const keepHash =
    parsed.data.currentSessionKeyHash ||
    sha256Hex(verifiedUser.sessionId || verifiedUser.bearerToken);

  await supabaseAdmin
    .from('user_sessions')
    .update({
      revoked_at: new Date().toISOString(),
      revoked_scope: 'recovery',
    })
    .eq('user_id', verifiedUser.id)
    .is('revoked_at', null)
    .neq('session_key_hash', keepHash);

  // Also sign out other Supabase Auth sessions upstream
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

  // Record non-sensitive security events
  await supabaseAdmin.from('security_events').insert([
    {
      user_id: verifiedUser.id,
      event_type: 'passphrase_recovered',
      event_summary: 'Vault passphrase recovered with Personal Recovery Key.',
    },
    {
      user_id: verifiedUser.id,
      event_type: 'sessions_revoked',
      event_summary: 'Other sessions signed out following vault recovery.',
    },
  ]);

  let emailSent = false;
  try {
    const spec = SERVER_SECURITY_EVENT_CATALOG.passphrase_recovered;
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

  res.status(200).json({
    ok: true,
    otherSessionsRevoked: true,
    upstreamSessionsRevoked: upstreamRevoked,
    emailSent,
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleRecoveryComplete(req, res);
}
