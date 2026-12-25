import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import {
  LOK_OFFICIAL_EMAIL,
  SERVER_SECURITY_EVENT_CATALOG,
  renderLokEmailTemplate,
  type EmailTemplatePayload,
  type ServerSecurityEmailEventKey,
} from '../../src/lib/email/templates.js';

export interface VerifiedBearerUser {
  id: string;
  email: string;
  emailConfirmed: boolean;
  aal: 'aal1' | 'aal2';
  sessionId: string | null;
  bearerToken: string;
  name?: string;
}

export function constantTimeMatch(
  provided: string | undefined,
  expected: string | undefined
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function hmacSha256Hex(secret: string, value: string): string {
  return crypto.createHmac('sha256', secret).update(value, 'utf8').digest('hex');
}

const EPHEMERAL_RUNTIME_RATE_SALT = crypto.randomBytes(32).toString('hex');

export function getOtpHmacSecret(): string | null {
  const s = (process.env.LOK_OTP_HMAC_SECRET || '').trim();
  if (!s || s.length < 16) return null;
  return s;
}

export function getRuntimeRateSalt(): string {
  const dedicated = (process.env.LOK_RATE_LIMIT_HMAC_SECRET || '').trim();
  if (dedicated.length >= 32) return dedicated;
  const otp = getOtpHmacSecret();
  if (otp) return otp;
  // Serverless instances must agree on the same pseudonymization secret.
  // Derive an independent fallback from a server-only credential, never a public key.
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (service) return hmacSha256Hex(service, 'lok:rate-limit:v1');
  return EPHEMERAL_RUNTIME_RATE_SALT;
}

export function generateSixDigitOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function isPayloadWithinLimit(req: VercelRequest, maxBytes = 16_384): boolean {
  const contentLength = req.headers['content-length'];
  const lengthStr = Array.isArray(contentLength) ? contentLength[0] : contentLength;
  if (lengthStr) {
    const parsedLen = Number.parseInt(lengthStr, 10);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return false;
    }
  }
  if (req.body !== undefined && req.body !== null) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
      return false;
    }
  }
  return true;
}

function getAllowedOriginSet(): Set<string> {
  const allowedOrigins = new Set<string>([
    'https://lok-snowy.vercel.app',
  ]);

  const configuredSite = (
    process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || process.env.VITE_SITE_URL ||
    ''
  ).trim();
  if (configuredSite) {
    try {
      allowedOrigins.add(new URL(configuredSite).origin);
    } catch {
      // ignore invalid URL
    }
  }

  const vercelUrl = (process.env.VERCEL_URL || '').trim();
  if (vercelUrl) {
    allowedOrigins.add(`https://${vercelUrl.replace(/^https?:\/\//, '')}`);
  }

  return allowedOrigins;
}

function isTrustedOriginString(raw: string, hostHeader: string | string[] | undefined): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }

  if (parsed.username || parsed.password || Array.isArray(hostHeader)) return false;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  const deployed = process.env.VERCEL_ENV === 'production' ||
    process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'production';
  if (local) return !deployed && ['http:', 'https:'].includes(parsed.protocol) &&
    (parsed.host === hostHeader || parsed.port === '3000');
  return parsed.protocol === 'https:' &&
    (getAllowedOriginSet().has(parsed.origin) || (!deployed && parsed.host === hostHeader));
}

export function validateRequestOrigin(req: VercelRequest): boolean {
  if (['sec-fetch-site', 'origin', 'referer'].some(key => Array.isArray(req.headers[key]))) return false;
  const fetchSiteHeader = req.headers['sec-fetch-site'];
  const fetchSite = Array.isArray(fetchSiteHeader) ? fetchSiteHeader[0] : fetchSiteHeader;
  if (fetchSite && fetchSite.toLowerCase() === 'cross-site') {
    return false;
  }

  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (origin !== undefined) {
    return isTrustedOriginString(origin, req.headers.host);
  }

  const refererHeader = req.headers.referer;
  const referer = Array.isArray(refererHeader) ? refererHeader[0] : refererHeader;
  if (referer !== undefined) {
    return isTrustedOriginString(referer, req.headers.host);
  }

  // Preserve non-browser API clients and same-origin requests with referrer suppression.
  return !fetchSite || fetchSite.toLowerCase() === 'same-origin';
}

export function getClientIpHash(req: VercelRequest, saltSecret: string): string {
  const vercelFwd = req.headers['x-vercel-forwarded-for'];
  const rawVercelFwd = Array.isArray(vercelFwd) ? vercelFwd[0] : vercelFwd;
  const vercelIp = rawVercelFwd?.split(',')[0]?.trim();

  const realIpHeader = req.headers['x-real-ip'];
  const realIp = Array.isArray(realIpHeader) ? realIpHeader[0] : realIpHeader;

  const fwd = req.headers['x-forwarded-for'];
  const rawFwd = Array.isArray(fwd) ? fwd[0] : fwd;
  const firstFwdIp = rawFwd?.split(',')[0]?.trim();

  const socketIp = req.socket?.remoteAddress?.trim();
  const ip = vercelIp || realIp?.trim() || firstFwdIp || socketIp || 'unknown';
  return hmacSha256Hex(saltSecret, `ip:${ip}`);
}

function parseJwtClaimsUnsafe(jwt: string): { aal?: string; session_id?: string } {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return {};
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(json) as { aal?: string; session_id?: string };
  } catch {
    return {};
  }
}

export function computeSessionBindingHash(
  user: Pick<VerifiedBearerUser, 'id' | 'sessionId' | 'bearerToken'>
): string {
  const anchor = user.sessionId ? `sid:${user.sessionId}` : `tok:${sha256Hex(user.bearerToken)}`;
  return sha256Hex(`${user.id}:${anchor}`);
}

export function getSupabaseUrlServer(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
}

export function getSupabasePublishableKeyServer(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
}

export function getSupabaseServiceClient(): SupabaseClient | null {
  const url = getSupabaseUrlServer();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifySupabaseBearerUser(
  authHeaderRaw: string | string[] | undefined,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<VerifiedBearerUser | null> {
  if (Array.isArray(authHeaderRaw)) return null;
  const authHeader = authHeaderRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192 || !/^[\w.-]+$/.test(token)) return null;

  const supabaseUrl = getSupabaseUrlServer();
  const publishableKey = getSupabasePublishableKeyServer();
  if (!supabaseUrl || !publishableKey) return null;

  let res: Response;
  try {
    res = await fetchImpl(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: { Authorization: `Bearer ${token}`, apikey: publishableKey },
    });
  } catch { return null; }
  if (!res.ok) return null;
  const user = (await res.json().catch(() => null)) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
    user_metadata?: { full_name?: string; name?: string };
  };

  if (typeof user?.id !== 'string' || !user.id || typeof user?.email !== 'string' || !user.email) return null;

  // Inspect verified JWT claims strictly AFTER Supabase confirmed token authenticity
  const claims = parseJwtClaimsUnsafe(token);
  const aal: 'aal1' | 'aal2' = claims.aal === 'aal2' ? 'aal2' : 'aal1';

  return {
    id: user.id,
    email: user.email,
    emailConfirmed: Boolean(user.email_confirmed_at),
    aal,
    sessionId: claims.session_id || null,
    bearerToken: token,
    name: user.user_metadata?.full_name || user.user_metadata?.name,
  };
}

export async function assertSessionNotRevoked(
  supabaseAdmin: SupabaseClient,
  user: Pick<VerifiedBearerUser, 'id' | 'sessionId' | 'bearerToken'>
): Promise<boolean> {
  // An expired/deleted Supabase Auth session is not made active by a missing
  // local user_sessions row. The service-only RPC checks both in one read.
  if (!user.sessionId) return false;
  try {
    const { data, error } = await supabaseAdmin.rpc('lok_service_session_is_active', {
      p_user_id: user.id,
      p_session_id: user.sessionId,
      p_session_key_hash: computeSessionBindingHash(user),
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

export function mapRpcVaultConfigRow(row: Record<string, unknown>) {
  return {
    id: String(row.config_id),
    userId: String(row.config_user_id),
    kdfAlgorithm: String(row.config_kdf_algorithm) as 'PBKDF2-SHA256',
    kdfIterations: Number(row.config_kdf_iterations),
    kdfSalt: String(row.config_kdf_salt),
    wrappedVek: String(row.config_wrapped_vek),
    wrapIv: String(row.config_wrap_iv),
    encryptionVersion: Number(row.config_encryption_version),
    recoveryWrappedVek: (row.config_recovery_wrapped_vek as string | null) ?? null,
    recoveryWrapIv: (row.config_recovery_wrap_iv as string | null) ?? null,
    recoveryKdfSalt: (row.config_recovery_kdf_salt as string | null) ?? null,
    recoveryKeyFingerprint: (row.config_recovery_key_fingerprint as string | null) ?? null,
    recoveryKeyVersion:
      typeof row.config_recovery_key_version === 'number' ? row.config_recovery_key_version : 0,
    recoveryEnabledAt: (row.config_recovery_enabled_at as string | null) ?? null,
    recoveryRotatedAt: (row.config_recovery_rotated_at as string | null) ?? null,
    createdAt: String(row.config_created_at),
    updatedAt: String(row.config_updated_at),
  };
}

export async function checkUserHasVerifiedMfa(
  supabaseAdmin: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin.auth.admin.mfa.listFactors({ userId });
  // Unavailability is distinct from "no enrolled factors".
  if (error || !data || !Array.isArray(data.factors)) throw new Error('MFA_STATUS_UNAVAILABLE');
  return data.factors.some((factor) => factor.status === 'verified');
}

export async function enforcePersistentRateLimit(
  supabaseAdmin: SupabaseClient,
  bucketKey: string,
  windowSeconds: number,
  maxRequests: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const { data, error } = await supabaseAdmin.rpc('check_and_increment_rate_limit', {
    p_bucket_key: bucketKey,
    p_window_seconds: windowSeconds,
    p_max_requests: maxRequests,
  });

  if (error) {
    throw new Error('Rate limit verification failed.');
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (typeof row?.allowed !== 'boolean') throw new Error('Invalid rate limit state.');
  const seconds = Number(row.retry_after_seconds ?? 60);
  return { allowed: row.allowed, retryAfterSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 60 };
}

export function resolveOfficialLogoPath(): string {
  const cwdCandidate = path.resolve(process.cwd(), 'public/brand/logo.png');
  if (fs.existsSync(cwdCandidate)) {
    return cwdCandidate;
  }

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const moduleCandidate = path.resolve(moduleDir, '../../public/brand/logo.png');
  if (fs.existsSync(moduleCandidate)) {
    return moduleCandidate;
  }

  throw new Error('Official LOK logo asset not found.');
}

let smtpTransport: ReturnType<typeof nodemailer.createTransport> | undefined;
let transportConfigHash = '';
// An in-memory change detector, not a password verifier. Protect this tag with
// a per-process random key; no reusable unkeyed password digest is retained.
const transportConfigTagKey = crypto.randomBytes(32);

export async function dispatchLokEmailViaSmtp(
  payload: Omit<EmailTemplatePayload, 'logoSrc'>
): Promise<{ messageId: string }> {
  const smtpUser = (process.env.GMAIL_SMTP_USER || LOK_OFFICIAL_EMAIL).trim();
  const smtpPass = (process.env.GMAIL_SMTP_APP_PASSWORD || '').trim();
  if (!smtpPass) {
    throw new Error('SMTP_NOT_CONFIGURED');
  }

  const rendered = renderLokEmailTemplate({
    ...payload,
    logoSrc: 'https://lok-snowy.vercel.app/brand/logo.png',
  });

  const configHash = crypto.createHmac('sha256', transportConfigTagKey).update(JSON.stringify([smtpUser, smtpPass])).digest('hex');
  if (!smtpTransport || transportConfigHash !== configHash) {
    smtpTransport?.close();
    smtpTransport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      pool: true,
      maxConnections: 2,
      maxMessages: 25,
      maxRequeues: 0,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 12_000,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });
    transportConfigHash = configHash;
  }

  const info = await smtpTransport.sendMail({
    from: `LOK <${smtpUser}>`,
    to: payload.recipientEmail,
    replyTo: LOK_OFFICIAL_EMAIL,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });

  return { messageId: info.messageId };
}

export interface SmtpErrorClassification {
  kind: 'smtp_not_configured' | 'ambiguous' | 'transient';
  code: string;
}

const PRE_SEND_SMTP_COMMANDS = new Set([
  'CONN',
  'EHLO',
  'HELO',
  'STARTTLS',
  'AUTH',
  'MAIL FROM',
  'RCPT TO',
]);

const NETWORK_AMBIGUOUS_CODES = new Set(['ETIMEDOUT', 'ESOCKET', 'ECONNRESET', 'EPIPE']);

export function classifySmtpDeliveryError(err: unknown): SmtpErrorClassification {
  if (err instanceof Error && err.message === 'SMTP_NOT_CONFIGURED') {
    return { kind: 'smtp_not_configured', code: 'smtp_not_configured' };
  }

  const errObj = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    command?: unknown;
    responseCode?: unknown;
    message?: unknown;
  };

  const rawCode = typeof errObj.code === 'string' ? errObj.code.trim().toUpperCase() : '';
  const command = typeof errObj.command === 'string' ? errObj.command.trim().toUpperCase() : '';
  const responseCode = typeof errObj.responseCode === 'number' ? errObj.responseCode : 0;
  const message = typeof errObj.message === 'string' ? errObj.message : '';

  if (responseCode >= 400 && responseCode < 600) {
    return { kind: 'transient', code: `smtp_${responseCode}` };
  }

  if (command === 'DATA') {
    return { kind: 'ambiguous', code: 'smtp_data_ambiguous' };
  }

  const isSocketOrTimeout =
    NETWORK_AMBIGUOUS_CODES.has(rawCode) ||
    /timed out|timeout|socket closed|unexpected socket close|connection closed/i.test(message);

  if (isSocketOrTimeout && (!command || !PRE_SEND_SMTP_COMMANDS.has(command))) {
    const normalized = rawCode
      ? rawCode.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)
      : 'ambiguous';
    return { kind: 'ambiguous', code: `smtp_${normalized || 'ambiguous'}` };
  }

  const normalized = rawCode
    ? rawCode.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)
    : 'send_failed';
  return { kind: 'transient', code: `smtp_${normalized || 'send_failed'}` };
}

export function setNoStoreHeaders(res: VercelResponse): void {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
}

export function sendRateLimitExceeded(
  res: VercelResponse,
  retryAfterSeconds: number,
  error: string,
  extra: Record<string, unknown> = {}
): void {
  const normalizedRetry = Math.max(1, Math.ceil(retryAfterSeconds || 60));
  setNoStoreHeaders(res);
  res.setHeader('Retry-After', String(normalizedRetry));
  res.status(429).json({
    error,
    retryAfterSeconds: normalizedRetry,
    ...extra,
  });
}

const OP_ALERT_COOLDOWN_MS = 300_000;
const opAlertCooldownCache = new Map<string, number>();

export async function recordOperationalSecurityEvent(
  supabaseAdmin: SupabaseClient | null | undefined,
  opts: {
    eventType:
      | 'rate_limit_exceeded'
      | 'origin_rejected'
      | 'auth_failed'
      | 'otp_verification_failed'
      | 'session_revoked'
      | 'authorization_rejected'
      | 'account_deleted'
      | 'vault_recovery_completed'
      | 'welcome_email_failed'
      | 'welcome_email_ambiguous';
    route: string;
    ipHash?: string;
    userIdHash?: string;
    detail?: string;
  }
): Promise<void> {
  if (!supabaseAdmin) return;
  try {
    // Bounded per-instance cooldown throttle prevents alert flooding during abusive bursts.
    const cdBucket = `${opts.eventType}:${opts.route}:${opts.ipHash || opts.userIdHash || 'anon'}`;
    const now = Date.now();
    const lastLogged = opAlertCooldownCache.get(cdBucket);
    if (lastLogged !== undefined && now - lastLogged < OP_ALERT_COOLDOWN_MS) {
      return;
    }
    if (opAlertCooldownCache.size >= 1_000) {
      opAlertCooldownCache.clear();
    }
    opAlertCooldownCache.set(cdBucket, now);

    const tbl = (supabaseAdmin as unknown as {
      from?: (name: string) => { insert?: (payload: Record<string, unknown>) => Promise<unknown> };
    }).from?.('operational_security_events');

    if (tbl && typeof tbl.insert === 'function') {
      await tbl.insert({
        event_type: opts.eventType,
        route: opts.route.slice(0, 80),
        ip_hash: opts.ipHash ? opts.ipHash.slice(0, 64) : null,
        user_id_hash: opts.userIdHash ? opts.userIdHash.slice(0, 64) : null,
        detail: opts.detail ? opts.detail.slice(0, 160) : null,
      });
    }
  } catch {
    // Monitoring writes must remain strictly non-blocking and defensive.
  }
}

export function assertPostRequest(
  req: VercelRequest,
  res: VercelResponse,
  maxBytes?: number,
  checkOrigin = true
): boolean {
  setNoStoreHeaders(res);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return false;
  }
  if (maxBytes && !isPayloadWithinLimit(req, maxBytes)) {
    res.status(413).json({ error: 'Request payload too large.' });
    return false;
  }
  if (checkOrigin && !validateRequestOrigin(req)) {
    res.status(403).json({ error: 'Untrusted request origin.' });
    return false;
  }
  return true;
}

export async function verifyActiveAuthenticatedUser(
  req: VercelRequest,
  res: VercelResponse,
  supabaseAdmin: SupabaseClient,
  opts: {
    verifyUser?: typeof verifySupabaseBearerUser;
    checkSessionActive?: typeof assertSessionNotRevoked;
    unauthMessage?: string;
    requireEmailConfirmed?: boolean;
    sessionRevokedMessage?: string;
  } = {}
): Promise<VerifiedBearerUser | null> {
  const verifiedUser = await (opts.verifyUser ?? verifySupabaseBearerUser)(
    req.headers.authorization
  );
  if (!verifiedUser) {
    res.status(401).json({ error: opts.unauthMessage ?? 'Authentication required.' });
    return null;
  }
  if (opts.requireEmailConfirmed && !verifiedUser.emailConfirmed) {
    res.status(403).json({ error: 'A verified account email address is required.' });
    return null;
  }
  const sessionActive = await (opts.checkSessionActive ?? assertSessionNotRevoked)(
    supabaseAdmin,
    verifiedUser
  );
  if (!sessionActive) {
    res.status(401).json({
      code: 'session_revoked',
      error: opts.sessionRevokedMessage ?? 'Your current session has been revoked. Sign in again.',
    });
    return null;
  }
  return verifiedUser;
}

export async function requireMfaAal2IfEnrolled(
  res: VercelResponse,
  supabaseAdmin: SupabaseClient,
  user: VerifiedBearerUser,
  hasMfaFn: typeof checkUserHasVerifiedMfa = checkUserHasVerifiedMfa,
  errorMessage = 'Two-factor verification required.'
): Promise<boolean> {
  if (user.aal === 'aal2') return true;
  let mfaEnrolled: boolean;
  try {
    mfaEnrolled = await hasMfaFn(supabaseAdmin, user.id);
    if (typeof mfaEnrolled !== 'boolean') throw new Error('MFA_STATUS_UNAVAILABLE');
  } catch {
    res.status(503).json({ code: 'mfa_status_unavailable', error: 'Unable to verify two-factor authentication. Please try again.' });
    return false;
  }
  if (mfaEnrolled) {
    res.status(403).json({
      code: 'mfa_required',
      error: errorMessage,
    });
    return false;
  }
  return true;
}

export async function sendSecurityEventEmailBestEffort(
  dispatchEmail: typeof dispatchLokEmailViaSmtp | undefined,
  eventKey: ServerSecurityEmailEventKey,
  user: Pick<VerifiedBearerUser, 'email' | 'name'>,
  includeNoticeFields = false
): Promise<boolean> {
  try {
    const spec = SERVER_SECURITY_EVENT_CATALOG[eventKey];
    await (dispatchEmail ?? dispatchLokEmailViaSmtp)({
      template: spec.template,
      recipientEmail: user.email,
      recipientName: user.name,
      alertAction: spec.alertAction,
      ...(includeNoticeFields
        ? { noticeHeading: spec.noticeHeading, noticeBody: spec.noticeBody }
        : {}),
    });
    return true;
  } catch {
    return false;
  }
}
