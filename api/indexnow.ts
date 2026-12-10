import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  PRODUCTION_ORIGIN,
  PUBLIC_INDEXABLE_ROUTES,
  isPublicIndexableRoute,
} from '../src/lib/seo/seoMetadata.js';
import {
  assertPostRequest,
  constantTimeMatch,
  enforcePersistentRateLimit,
  getClientIpHash,
  getRuntimeRateSalt,
  getSupabaseServiceClient,
  recordOperationalSecurityEvent,
  sendRateLimitExceeded,
} from './_lib/securityServer.js';

const ALLOWED_INDEXNOW_HOSTS = new Set([
  'api.indexnow.org',
  'www.bing.com',
  'search.naver.com',
  'yandex.com',
]);

const indexNowBodySchema = z.object({
  urls: z.array(z.string().url()).min(1).max(20).optional(),
  dryRun: z.boolean().optional(),
});

function validateIndexNowEndpoint(raw: string | undefined): string {
  const candidate = (raw || 'https://api.indexnow.org/indexnow').trim();
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'https:' || !ALLOWED_INDEXNOW_HOSTS.has(parsed.hostname)) {
    throw new Error('INDEXNOW_ENDPOINT must use HTTPS on an approved IndexNow host.');
  }
  return parsed.toString();
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!assertPostRequest(req, res, 16_384, false)) return;

  const supabaseAdmin = getSupabaseServiceClient();
  const ipHash = getClientIpHash(req, getRuntimeRateSalt());

  const expectedSecret = process.env.LOK_INDEXNOW_TRIGGER_SECRET?.trim();
  const providedHeader = req.headers['x-lok-internal-secret'];
  const providedBearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice('Bearer '.length).trim()
    : undefined;
  const candidateSecret = Array.isArray(providedHeader)
    ? providedHeader[0]
    : providedHeader || providedBearer;

  if (!constantTimeMatch(candidateSecret, expectedSecret)) {
    if (supabaseAdmin) {
      await recordOperationalSecurityEvent(supabaseAdmin, {
        eventType: 'auth_failed',
        route: '/api/indexnow',
        ipHash,
        detail: 'invalid_indexnow_secret',
      });
      try {
        const failRate = await enforcePersistentRateLimit(
          supabaseAdmin,
          `indexnow_fail:ip:${ipHash}`,
          900,
          10
        );
        if (!failRate.allowed) {
          sendRateLimitExceeded(res, failRate.retryAfterSeconds, 'Too many unauthorized attempts.');
          return;
        }
      } catch {
        // ignore rate limit errors on fail path
      }
    }
    res.status(401).json({ error: 'Valid deployment trigger authorization is required.' });
    return;
  }

  if (supabaseAdmin) {
    try {
      const rl = await enforcePersistentRateLimit(supabaseAdmin, `indexnow:ip:${ipHash}`, 900, 10);
      if (!rl.allowed) {
        sendRateLimitExceeded(res, rl.retryAfterSeconds, 'Too many IndexNow requests.');
        return;
      }
    } catch {
      res.status(503).json({ error: 'Rate limiting service unavailable.' });
      return;
    }
  }

  const indexNowKey = (process.env.INDEXNOW_KEY || '').trim();
  if (!indexNowKey || !/^[a-zA-Z0-9-]{8,128}$/.test(indexNowKey)) {
    res.status(503).json({
      error: 'INDEXNOW_KEY is not configured or invalid (expected 8-128 alphanumeric/hyphen chars).',
    });
    return;
  }

  const parsed = indexNowBodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid IndexNow payload.' });
    return;
  }

  const candidateUrls =
    parsed.data.urls ?? PUBLIC_INDEXABLE_ROUTES.map((route) => `${PRODUCTION_ORIGIN}${route}`);

  // Strictly filter to canonical production public URLs only (never private/auth/preview URLs)
  const verifiedPublicUrls: string[] = [];
  for (const rawUrl of candidateUrls) {
    const u = new URL(rawUrl);
    if (u.origin !== PRODUCTION_ORIGIN || u.search || u.hash) {
      res.status(400).json({ error: `Rejected non-canonical URL: ${rawUrl}` });
      return;
    }
    const normalizedPath = u.pathname !== '/' && u.pathname.endsWith('/') ? u.pathname.slice(0, -1) : u.pathname;
    if (!isPublicIndexableRoute(normalizedPath)) {
      res.status(400).json({ error: `Rejected non-public or non-indexable route: ${normalizedPath}` });
      return;
    }
    verifiedPublicUrls.push(`${PRODUCTION_ORIGIN}${normalizedPath}`);
  }

  const endpoint = validateIndexNowEndpoint(process.env.INDEXNOW_ENDPOINT);
  const payload = {
    host: new URL(PRODUCTION_ORIGIN).hostname,
    key: indexNowKey,
    keyLocation: `${PRODUCTION_ORIGIN}/${indexNowKey}.txt`,
    urlList: Array.from(new Set(verifiedPublicUrls)),
  };

  if (parsed.data.dryRun) {
    res.status(200).json({ ok: true, dryRun: true, endpoint, submitted: payload.urlList });
    return;
  }

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    });

    if (!upstream.ok) {
      res.status(502).json({
        error: `IndexNow upstream returned HTTP ${upstream.status}`,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      status: upstream.status,
      submitted: payload.urlList,
    });
  } catch {
    res.status(500).json({ error: 'Unable to reach IndexNow endpoint.' });
  }
}
