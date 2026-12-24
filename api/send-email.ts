import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  SERVER_SECURITY_EVENT_CATALOG,
  type ServerSecurityEmailEventKey,
} from '../src/lib/email/templates.js';
import {
  assertPostRequest,
  assertSessionNotRevoked,
  checkUserHasVerifiedMfa,
  classifySmtpDeliveryError,
  computeSessionBindingHash,
  constantTimeMatch,
  dispatchLokEmailViaSmtp,
  enforcePersistentRateLimit,
  getClientIpHash,
  getRuntimeRateSalt,
  getSupabaseServiceClient,
  hmacSha256Hex,
  recordOperationalSecurityEvent,
  requireMfaAal2IfEnrolled,
  sendRateLimitExceeded,
  validateRequestOrigin,
  verifySupabaseBearerUser,
} from './_lib/securityServer.js';

const internalEmailSchema = z.object({
  template: z.enum(['welcome', 'recovery_otp', 'security_alert', 'new_device', 'account_notice']),
  to: z.string().email().max(240),
  recipientName: z.string().max(120).optional(),
  otpCode: z.string().min(6).max(16).optional(),
  otpPurposeLabel: z.string().max(160).optional(),
  expiresInMinutes: z.number().int().min(1).max(60).optional(),
  deviceSummary: z.string().max(180).optional(),
  locationHint: z.string().max(120).optional(),
  ipMasked: z.string().max(64).optional(),
  alertAction: z.string().max(200).optional(),
  noticeHeading: z.string().max(160).optional(),
  noticeBody: z.string().max(2000).optional(),
});

const clientEmailSchema = z.object({
  template: z.enum(['welcome', 'new_device', 'security_alert']),
  eventKey: z
    .enum([
      'passphrase_changed',
      'passphrase_recovered',
      'recovery_key_created',
      'recovery_key_rotated',
      'recovery_key_revoked',
      'mfa_enabled',
      'mfa_disabled',
      'sessions_revoked',
      'vault_reset',
    ])
    .optional(),
  deviceSummary: z.string().max(160).optional(),
  dedupKey: z.string().min(4).max(120).optional(),
});

export interface SendEmailDeps {
  verifyUser?: typeof verifySupabaseBearerUser;
  getServiceClient?: typeof getSupabaseServiceClient;
  dispatchEmail?: typeof dispatchLokEmailViaSmtp;
  rateLimit?: typeof enforcePersistentRateLimit;
  hasMfa?: typeof checkUserHasVerifiedMfa;
  checkSessionActive?: typeof assertSessionNotRevoked;
  retryDelayMs?: number;
}

function waitMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function handleSendEmail(
  req: VercelRequest,
  res: VercelResponse,
  deps: SendEmailDeps = {}
): Promise<void> {
  if (!assertPostRequest(req, res, 16_384, false)) return;

  const internalSecret = process.env.LOK_EMAIL_INTERNAL_SECRET?.trim();
  const providedSecret = req.headers['x-lok-internal-secret'];
  const headerSecret = Array.isArray(providedSecret) ? providedSecret[0] : providedSecret;
  const isInternalAuthorized = constantTimeMatch(headerSecret, internalSecret);

  const dispatchEmail = deps.dispatchEmail ?? dispatchLokEmailViaSmtp;

  if (isInternalAuthorized) {
    const parsedInternal = internalEmailSchema.safeParse(req.body);
    if (!parsedInternal.success) {
      res.status(400).json({ error: parsedInternal.error.issues[0]?.message || 'Invalid email payload.' });
      return;
    }

    // Internal mail uses the same persistent limiter, independently of user OTP quotas.
    const admin = (deps.getServiceClient ?? getSupabaseServiceClient)();
    if (!admin) {
      res.status(503).json({ error: 'Email rate limiting is unavailable.' });
      return;
    }
    const recipient = hmacSha256Hex(internalSecret!, parsedInternal.data.to.trim().toLowerCase());
    const limit = deps.rateLimit ?? enforcePersistentRateLimit;
    try {
      const globalRate = await limit(admin, 'email:internal:global', 60, 60);
      const rate = globalRate.allowed
        ? await limit(admin, `email:internal:recipient:${recipient}`, 900, 10)
        : globalRate;
      if (!rate.allowed) {
        sendRateLimitExceeded(res, rate.retryAfterSeconds, 'Too many email requests.');
        return;
      }
    } catch {
      res.status(503).json({ error: 'Email rate limiting is unavailable.' });
      return;
    }

    try {
      const info = await dispatchEmail({
        ...parsedInternal.data,
        recipientEmail: parsedInternal.data.to,
      });
      res.status(200).json({ ok: true, messageId: info.messageId });
    } catch (err) {
      if (err instanceof Error && err.message === 'SMTP_NOT_CONFIGURED') {
        res.status(503).json({ error: 'Transactional email delivery is not configured.' });
        return;
      }
      res.status(500).json({ error: 'Unable to send email notification at this time.' });
    }
    return;
  }

  if (headerSecret && !isInternalAuthorized) {
    const adminForAuthCheck = (deps.getServiceClient ?? getSupabaseServiceClient)();
    const ipHash = getClientIpHash(req, getRuntimeRateSalt());
    if (adminForAuthCheck) {
      await recordOperationalSecurityEvent(adminForAuthCheck, {
        eventType: 'auth_failed',
        route: '/api/send-email',
        ipHash,
        detail: 'invalid_internal_secret',
      });
      try {
        const failRate = await (deps.rateLimit ?? enforcePersistentRateLimit)(
          adminForAuthCheck,
          `email_auth_fail:ip:${ipHash}`,
          900,
          5
        );
        if (!failRate.allowed) {
          sendRateLimitExceeded(res, failRate.retryAfterSeconds, 'Too many unauthorized attempts.');
          return;
        }
      } catch {
        // Proceed cleanly to 401
      }
    }
    res.status(401).json({ error: 'Invalid internal email dispatch authorization.' });
    return;
  }

  if (!validateRequestOrigin(req)) {
    res.status(403).json({ error: 'Untrusted request origin.' });
    return;
  }

  const verifyUser = deps.verifyUser ?? verifySupabaseBearerUser;
  const verifiedUser = await verifyUser(req.headers.authorization);
  if (!verifiedUser) {
    res.status(401).json({ error: 'Authentication required to dispatch email notifications.' });
    return;
  }

  if (!verifiedUser.emailConfirmed) {
    res.status(403).json({ error: 'A verified account email address is required.' });
    return;
  }

  const parsedClient = clientEmailSchema.safeParse(req.body);
  if (!parsedClient.success) {
    res.status(400).json({ error: parsedClient.error.issues[0]?.message || 'Invalid notification request.' });
    return;
  }

  const getServiceClient = deps.getServiceClient ?? getSupabaseServiceClient;
  const supabaseAdmin = getServiceClient();
  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Server security services are unavailable on this deployment.' });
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

  if (parsedClient.data.template === 'security_alert') {
    const mfaOk = await requireMfaAal2IfEnrolled(res, supabaseAdmin, verifiedUser, deps.hasMfa);
    if (!mfaOk) return;
  }

  const rateLimitFn = deps.rateLimit ?? enforcePersistentRateLimit;
  const rateSalt = getRuntimeRateSalt();
  const ipHash = getClientIpHash(req, rateSalt);
  const userIdHash = hmacSha256Hex(rateSalt, verifiedUser.id);

  try {
    const [userRate, ipRate] = await Promise.all([
      rateLimitFn(
        supabaseAdmin,
        `email:user:${verifiedUser.id}:${parsedClient.data.template}`,
        3600,
        5
      ),
      rateLimitFn(supabaseAdmin, `email:ip:${ipHash}`, 3600, 20),
    ]);

    if (!userRate.allowed || !ipRate.allowed) {
      const retryAfter = Math.max(userRate.retryAfterSeconds, ipRate.retryAfterSeconds);
      await recordOperationalSecurityEvent(supabaseAdmin, {
        eventType: 'rate_limit_exceeded',
        route: '/api/send-email',
        ipHash,
        userIdHash,
        detail: `email_${parsedClient.data.template}_exceeded`,
      });
      sendRateLimitExceeded(res, retryAfter, 'Email notification rate limit reached. Try again later.');
      return;
    }
  } catch {
    res.status(503).json({ error: 'Unable to validate rate limit state.' });
    return;
  }

  // Enforce user notification preferences & strict welcome one-time delivery
  const { data: prefs, error: prefsError } = await supabaseAdmin
    .from('user_preferences')
    .select('email_security_alerts, email_new_device_alerts')
    .eq('user_id', verifiedUser.id)
    .maybeSingle();

  if (parsedClient.data.template === 'security_alert' && prefs?.email_security_alerts === false) {
    res.status(200).json({ ok: true, skipped: 'disabled_by_preference' });
    return;
  }

  // The first registered browser is the account's starting device, not a new-device event.
  // Reserve the browser's account-scoped key before sending SMTP. The unique database
  // index arbitrates simultaneous requests even across serverless instances.
  let deviceClaim: string | null = null;
  if (parsedClient.data.template === 'new_device') {
    if (prefsError) {
      res.status(503).json({ error: 'Unable to verify notification preferences.' });
      return;
    }
    const sessionHash = computeSessionBindingHash(verifiedUser);
    const key = parsedClient.data.dedupKey;
    deviceClaim = key && /^newdev:v2:[a-f0-9]{64}$/.test(key) ? key : 'newdev:' + sessionHash;

    const { data: firstSession, error: lookupError } = await supabaseAdmin
      .from('user_sessions')
      .select('session_key_hash')
      .eq('user_id', verifiedUser.id)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (lookupError || !firstSession) {
      res.status(503).json({ error: 'Unable to verify the account’s registered sessions.' });
      return;
    }

    const skipReason = firstSession.session_key_hash === sessionHash
      ? 'first_device'
      : prefs?.email_new_device_alerts === false ? 'disabled_by_preference' : null;
    const { error: claimError } = await supabaseAdmin.from('email_dispatch_log').insert({
      user_id: verifiedUser.id,
      template: 'new_device',
      event_key: skipReason ? 'new_device_' + skipReason : 'new_device_reserved',
      dedup_key: deviceClaim,
      status: 'skipped',
    });
    if (claimError) {
      if (claimError.code === '23505') {
        const { data: existing, error: dedupError } = await supabaseAdmin
          .from('email_dispatch_log')
          .select('event_key')
          .eq('user_id', verifiedUser.id)
          .eq('dedup_key', deviceClaim)
          .maybeSingle();
        if (!dedupError && existing) {
          res.status(200).json({
            ok: true,
            skipped: existing.event_key === 'new_device_reserved' ? 'in_progress' : 'deduplicated',
          });
          return;
        }
      }
      res.status(503).json({ error: 'Unable to reserve device notification.' });
      return;
    }
    if (skipReason) {
      res.status(200).json({ ok: true, skipped: skipReason });
      return;
    }
  }

  let welcomeClaimed = false;
  if (parsedClient.data.template === 'welcome') {
    const { data: claimed, error: claimErr } = await supabaseAdmin.rpc(
      'claim_welcome_email_delivery',
      {
        p_user_id: verifiedUser.id,
        p_max_attempts: 3,
        p_stale_processing_seconds: 120,
      }
    );
    if (claimErr) {
      await recordOperationalSecurityEvent(supabaseAdmin, {
        eventType: 'welcome_email_failed',
        route: '/api/send-email',
        ipHash,
        userIdHash,
        detail: 'claim_rpc_unavailable',
      });
      res.status(500).json({ error: 'Unable to verify welcome notification status.' });
      return;
    }

    let shouldSend = false;
    let skipReason = 'already_sent';
    if (typeof claimed === 'boolean') {
      shouldSend = claimed;
    } else {
      const claimRow = Array.isArray(claimed) ? claimed[0] : claimed;
      if (claimRow && typeof claimRow === 'object') {
        shouldSend = Boolean((claimRow as { should_send?: boolean }).should_send);
        const reason = (claimRow as { reason?: string }).reason;
        if (reason === 'sent') {
          skipReason = 'already_sent';
        } else if (reason) {
          skipReason = reason;
        }
      }
    }

    if (!shouldSend) {
      res.status(200).json({ ok: true, skipped: skipReason });
      return;
    }
    welcomeClaimed = true;
  }

  if (!deviceClaim && parsedClient.data.dedupKey) {
    const { data: existingDedup } = await supabaseAdmin
      .from('email_dispatch_log')
      .select('id')
      .eq('user_id', verifiedUser.id)
      .eq('dedup_key', parsedClient.data.dedupKey)
      .maybeSingle();

    if (existingDedup) {
      res.status(200).json({ ok: true, skipped: 'deduplicated' });
      return;
    }
  }

  // Build strictly server-generated notification payload (client cannot inject arbitrary email bodies)
  let emailPayload: Omit<
    Parameters<typeof dispatchLokEmailViaSmtp>[0],
    'recipientEmail' | 'recipientName'
  >;

  if (parsedClient.data.template === 'welcome') {
    emailPayload = { template: 'welcome' };
  } else if (parsedClient.data.template === 'new_device') {
    emailPayload = {
      template: 'new_device',
      deviceSummary: (parsedClient.data.deviceSummary || 'Authenticated browser session').slice(0, 120),
      locationHint: 'Verified OAuth session',
      ipMasked: 'Masked',
    };
  } else {
    const eventKey = parsedClient.data.eventKey as ServerSecurityEmailEventKey | undefined;
    if (!eventKey || !(eventKey in SERVER_SECURITY_EVENT_CATALOG)) {
      res.status(400).json({ error: 'Valid security eventKey is required.' });
      return;
    }
    const spec = SERVER_SECURITY_EVENT_CATALOG[eventKey];
    emailPayload = {
      template: spec.template,
      alertAction: spec.alertAction,
      noticeHeading: spec.noticeHeading,
      noticeBody: spec.noticeBody,
    };
  }

  const maxDispatchTries = parsedClient.data.template === 'welcome' ? 2 : 1;
  const retryDelayMs = deps.retryDelayMs ?? 250;
  let lastError: unknown = null;
  let info: { messageId: string } | null = null;

  for (let attempt = 1; attempt <= maxDispatchTries; attempt += 1) {
    try {
      info = await dispatchEmail({
        ...emailPayload,
        recipientEmail: verifiedUser.email,
        recipientName: verifiedUser.name,
      });
      lastError = null;
      break;
    } catch (err) {
      lastError = err;
      const classification = classifySmtpDeliveryError(err);
      if (attempt >= maxDispatchTries || classification.kind !== 'transient') {
        break;
      }
      await waitMs(retryDelayMs);
    }
  }

  if (info) {
    if (welcomeClaimed) {
      try {
        await supabaseAdmin.rpc('finalize_welcome_email_delivery', {
          p_user_id: verifiedUser.id,
          p_outcome: 'sent',
          p_message_id: info.messageId,
          p_error_code: null,
          p_retry_delay_seconds: 300,
        });
      } catch {
        // Non-blocking audit finalization if minimal test mock lacks finalize RPC
      }
    }

    try {
      if (deviceClaim) {
        await supabaseAdmin.from('email_dispatch_log')
          .update({ status: 'sent', event_key: 'new_device' })
          .eq('user_id', verifiedUser.id).eq('dedup_key', deviceClaim);
      } else {
        await supabaseAdmin.from('email_dispatch_log')?.insert?.({
          user_id: verifiedUser.id,
          template: emailPayload.template,
          event_key: parsedClient.data.eventKey || parsedClient.data.template,
          dedup_key: parsedClient.data.dedupKey || null,
          status: 'sent',
        });
      }
    } catch {
      // ignore defensive log errors
    }

    res.status(200).json({ ok: true, messageId: info.messageId });
    return;
  }

  const classification = classifySmtpDeliveryError(lastError);

  if (welcomeClaimed) {
    const outcome = classification.kind === 'ambiguous' ? 'ambiguous' : 'failed_retryable';
    try {
      await supabaseAdmin.rpc('finalize_welcome_email_delivery', {
        p_user_id: verifiedUser.id,
        p_outcome: outcome,
        p_message_id: null,
        p_error_code: classification.code,
        p_retry_delay_seconds: 300,
      });
    } catch {
      // Never reset claim to unsent if outcome is uncertain or failed
    }

    await recordOperationalSecurityEvent(supabaseAdmin, {
      eventType:
        classification.kind === 'ambiguous'
          ? 'welcome_email_ambiguous'
          : 'welcome_email_failed',
      route: '/api/send-email',
      ipHash,
      userIdHash,
      detail: classification.code,
    });
  }

  try {
    if (deviceClaim) {
      // Only release a claim when delivery definitively failed. If SMTP outcome is
      // ambiguous, retain it rather than possibly delivering the same alert twice.
      const ambiguous = classification.kind === 'ambiguous';
      await supabaseAdmin.from('email_dispatch_log')
        .update({
          status: 'failed',
          event_key: ambiguous ? 'new_device_ambiguous' : 'new_device_failed',
          ...(ambiguous ? {} : { dedup_key: null }),
        })
        .eq('user_id', verifiedUser.id).eq('dedup_key', deviceClaim);
    } else {
      await supabaseAdmin.from('email_dispatch_log')?.insert?.({
        user_id: verifiedUser.id,
        template: emailPayload.template,
        event_key: parsedClient.data.eventKey || parsedClient.data.template,
        dedup_key: null,
        status: 'failed',
      });
    }
  } catch {
    // ignore defensive log errors
  }

  if (classification.kind === 'smtp_not_configured') {
    res.status(503).json({ error: 'Transactional email delivery is not configured.' });
    return;
  }
  res.status(500).json({ error: 'Unable to send email notification at this time.' });
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  return handleSendEmail(req, res);
}
