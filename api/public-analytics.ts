import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getRouteSeoMetadata } from '../src/lib/seo/seoMetadata.js';
import { GA_MEASUREMENT_ID, PRODUCTION_ANALYTICS_ORIGIN, isAnalyticsRoute, type AnalyticsRoute } from '../src/lib/privacy/analyticsRoutes.js';
import {
  assertPostRequest, getSupabaseServiceClient, enforcePersistentRateLimit,
  getClientIpHash, getRuntimeRateSalt, hmacSha256Hex, sendRateLimitExceeded,
} from './_lib/securityServer.js';

const host = new URL(PRODUCTION_ANALYTICS_ORIGIN).hostname;
const randomUuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseAnalyticsInput(body: unknown): { path: AnalyticsRoute; documentId: string } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const data = body as Record<string, unknown>;
  if (Object.keys(data).length !== 2 || typeof data.path !== 'string' || !isAnalyticsRoute(data.path) ||
      typeof data.documentId !== 'string' || !randomUuidV4.test(data.documentId)) return null;
  return { path: data.path, documentId: data.documentId.toLowerCase() };
}

export function buildMeasurementEvent(input: { path: AnalyticsRoute; documentId: string }, secret: string) {
  // Purpose-specific pseudonym only. Do not forward browser IDs/credentials or IPs to Google.
  const digest = hmacSha256Hex(secret, 'lok:public-analytics:v1:' + input.documentId);
  return {
    client_id: [digest.slice(0, 13), digest.slice(13, 26)].map(part => Number.parseInt(part, 16) || 1).join('.'),
    consent: { ad_user_data: 'DENIED', ad_personalization: 'DENIED' },
    events: [{
      name: 'page_view',
      params: {
        page_location: PRODUCTION_ANALYTICS_ORIGIN + input.path,
        page_title: getRouteSeoMetadata(input.path).title,
        session_id: Number.parseInt(digest.slice(32, 44), 16) || 1,
      },
    }],
  };
}

type Deps = {
  fetchImpl?: typeof fetch;
  rateLimit?: (key: string, seconds: number, max: number) => Promise<{ allowed: boolean; retryAfterSeconds: number }>;
  env?: NodeJS.ProcessEnv;
};

export async function handlePublicAnalytics(req: VercelRequest, res: VercelResponse, deps: Deps = {}) {
  if (!assertPostRequest(req, res, 256, false)) return;
  const env = deps.env ?? process.env;
  // Only the canonical production host and a first-party browser POST.
  if (env.VERCEL_ENV !== 'production' || req.headers.host !== host ||
      req.headers.origin !== PRODUCTION_ANALYTICS_ORIGIN ||
      (req.headers['sec-fetch-site'] !== undefined && req.headers['sec-fetch-site'] !== 'same-origin') ||
      req.headers.authorization || req.headers.cookie ||
      typeof req.headers['content-type'] !== 'string' ||
      !/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'])) {
    return res.status(403).json({ error: 'Request not allowed.' });
  }
  const body = parseAnalyticsInput(req.body);
  if (!body) return res.status(400).json({ error: 'Invalid public page event.' });
  const apiSecret = (env.LOK_GA4_API_SECRET || '').trim();
  if (!apiSecret || apiSecret.length > 256) return res.status(503).json({ error: 'Analytics unavailable.' });
  const admin = deps.rateLimit ? null : getSupabaseServiceClient();
  if (!deps.rateLimit && !admin) return res.status(503).json({ error: 'Analytics unavailable.' });
  const rate = deps.rateLimit ?? ((key, seconds, max) => enforcePersistentRateLimit(admin!, key, seconds, max));
  try {
    // Separate analytics buckets, never consume login/OTP rate limits.
    const ipDigest = getClientIpHash(req, getRuntimeRateSalt());
    const limit = await rate('analytics:ip:' + ipDigest, 60, 20);
    if (!limit.allowed) return sendRateLimitExceeded(res, limit.retryAfterSeconds, 'Too many public page events.');
    const global = await rate('analytics:global', 60, 300);
    if (!global.allowed) return sendRateLimitExceeded(res, global.retryAfterSeconds, 'Too many public page events.');
    const target = new URL('https://www.google-analytics.com/mp/collect');
    target.searchParams.set('measurement_id', GA_MEASUREMENT_ID);
    target.searchParams.set('api_secret', apiSecret);
    const response = await (deps.fetchImpl ?? fetch)(target, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(4000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildMeasurementEvent(body, apiSecret)),
    });
    if (!response.ok) return res.status(503).json({ error: 'Analytics unavailable.' });
    return res.status(204).end();
  } catch {
    // Never log a request, its identifier, or the Google API-secret-bearing URL.
    return res.status(503).json({ error: 'Analytics unavailable.' });
  }
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  return handlePublicAnalytics(req, res);
}
