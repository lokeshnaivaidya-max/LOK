import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import {
  LOK_CID_LOGO,
  LOK_OFFICIAL_EMAIL,
  SERVER_SECURITY_EVENT_CATALOG,
  renderLokEmailTemplate,
  type EmailTemplatePayload,
  type ServerSecurityEmailEventKey,
} from '../../src/lib/email/templates';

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
  return getOtpHmacSecret() || EPHEMERAL_RUNTIME_RATE_SALT;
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

export function validateRequestOrigin(req: VercelRequest): boolean {
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!origin) {
    // Non-browser / same-origin fetch without Origin header is allowed; browser cross-site POSTs always send Origin.
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  const allowedOrigins = new Set<string>([
    'https://lok-snowy.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  const configuredSite = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VITE_SITE_URL ||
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

  const hostHeader = req.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  if (host && (parsed.host === host || allowedOrigins.has(parsed.origin))) {
    return true;
  }

  return allowedOrigins.has(parsed.origin);
}

export function getClientIpHash(req: VercelRequest, saltSecret: string): string {
  const fwd = req.headers['x-forwarded-for'];
  const rawFwd = Array.isArray(fwd) ? fwd[0] : fwd;
  const firstIp = rawFwd?.split(',')[0]?.trim();
  const realIpHeader = req.headers['x-real-ip'];
  const realIp = Array.isArray(realIpHeader) ? realIpHeader[0] : realIpHeader;
  const ip = firstIp || realIp || 'unknown';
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
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
}

export function getSupabasePublishableKeyServer(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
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
  const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] : authHeaderRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) return null;

  const supabaseUrl = getSupabaseUrlServer();
  const publishableKey = getSupabasePublishableKeyServer();
  if (!supabaseUrl || !publishableKey) return null;

  const res = await fetchImpl(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: publishableKey,
    },
  });

  if (!res.ok) return null;
  const user = (await res.json()) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
    user_metadata?: { full_name?: string; name?: string };
  };

  if (!user?.id || !user?.email) return null;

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
  const sessionKeyHash = computeSessionBindingHash(user);
  try {
    const { data, error } = await supabaseAdmin
      .from('user_sessions')
      .select('revoked_at')
      .eq('user_id', user.id)
      .eq('session_key_hash', sessionKeyHash)
      .maybeSingle();

    if (error) {
      return false;
    }
    if (data && (data as { revoked_at?: string | null }).revoked_at) {
      return false;
    }
    return true;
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
  try {
    const { data, error } = await supabaseAdmin.auth.admin.mfa.listFactors({ userId });
    if (error || !data) return false;
    return (data.factors ?? []).some((factor) => factor.status === 'verified');
  } catch {
    return false;
  }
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
  return {
    allowed: Boolean(row?.allowed),
    retryAfterSeconds: Number(row?.retry_after_seconds ?? 60),
  };
}

export function resolveOfficialLogoPath(): string {
  const publicDir = path.resolve(process.cwd(), 'public');
  const candidate = path.resolve(publicDir, 'brand', 'logo.png');
  if (!candidate.startsWith(publicDir + path.sep) || !fs.existsSync(candidate)) {
    throw new Error('Official LOK logo asset not found.');
  }
  return candidate;
}

export async function dispatchLokEmailViaSmtp(
  payload: Omit<EmailTemplatePayload, 'logoSrc'>
): Promise<{ messageId: string }> {
  const smtpUser = (process.env.GMAIL_SMTP_USER || LOK_OFFICIAL_EMAIL).trim();
  const smtpPass = (process.env.GMAIL_SMTP_APP_PASSWORD || '').trim();
  if (!smtpPass) {
    throw new Error('SMTP_NOT_CONFIGURED');
  }

  const logoPath = resolveOfficialLogoPath();
  const rendered = renderLokEmailTemplate({
    ...payload,
    logoSrc: `cid:${LOK_CID_LOGO}`,
  });

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 12_000,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const info = await transporter.sendMail({
    from: `LOK <${smtpUser}>`,
    to: payload.recipientEmail,
    replyTo: LOK_OFFICIAL_EMAIL,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    attachments: [
      {
        filename: 'lok-logo.png',
        path: logoPath,
        cid: LOK_CID_LOGO,
        contentDisposition: 'inline',
      },
    ],
  });

  return { messageId: info.messageId };
}

export function assertPostRequest(
  req: VercelRequest,
  res: VercelResponse,
  maxBytes?: number,
  checkOrigin = true
): boolean {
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
  const mfaEnrolled = await hasMfaFn(supabaseAdmin, user.id);
  if (mfaEnrolled && user.aal !== 'aal2') {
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
