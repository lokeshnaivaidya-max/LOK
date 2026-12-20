import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  assertPostRequest,
  enforcePersistentRateLimit,
  getClientIpHash,
  getRuntimeRateSalt,
  getSupabasePublishableKeyServer,
  getSupabaseServiceClient,
  getSupabaseUrlServer,
  sendRateLimitExceeded,
} from './_lib/securityServer.js';

const input = z
  .object({
    method: z.enum(['GET', 'POST', 'PATCH', 'DELETE']),
    path: z.string().max(120),
    search: z.string().max(4096),
    body: z.record(z.string(), z.unknown()).optional(),
    accept: z.string().max(120).nullish(),
    prefer: z.string().max(200).nullish(),
  })
  .strict();

const tokenField = z.string().min(1).max(8192).regex(/^\S+$/);
const pkceBody = z.object({ auth_code: tokenField, code_verifier: tokenField }).strict();
const refreshBody = z.object({ refresh_token: tokenField }).strict();

const operations = new Set([
  'GET vault_configs',
  'POST vault_configs',
  'GET vault_items',
  'DELETE vault_items',
  'GET vault_collections',
  'POST vault_collections',
  'GET user_preferences',
  'POST user_preferences',
  'GET user_sessions',
  'POST user_sessions',
  'PATCH user_sessions',
  'GET security_events',
  'POST security_events',
  'POST rpc/sync_vault_item',
  'POST rpc/is_current_session_active',
  'POST rpc/mark_security_events_read',
  'POST rpc/revoke_other_user_sessions',
]);
const factor = /^\/auth\/v1\/factors\/[a-f0-9-]{36}$/i;
const challenge = /^\/auth\/v1\/factors\/[a-f0-9-]{36}\/(challenge|verify)$/i;

function allowed({ method, path, search, body }: z.infer<typeof input>): boolean {
  if (path === '/auth/v1/token') {
    if (method !== 'POST') return false;
    if (search === '?grant_type=pkce') return pkceBody.safeParse(body).success;
    return search === '?grant_type=refresh_token' && refreshBody.safeParse(body).success;
  }
  if (path === '/auth/v1/logout')
    return method === 'POST' && ['', '?scope=global', '?scope=local', '?scope=others'].includes(search);
  if (path.startsWith('/auth/v1/')) {
    if (search) return false;
    return (
      (method === 'GET' && path === '/auth/v1/user') ||
      (method === 'POST' && path === '/auth/v1/factors' && body?.factor_type === 'totp') ||
      (method === 'DELETE' && factor.test(path)) ||
      (method === 'POST' && challenge.test(path))
    );
  }
  if (!path.startsWith('/rest/v1/') || !operations.has(method + ' ' + path.slice(9))) return false;
  const query = new URLSearchParams(search);
  const keys = new Set(['select', 'order', 'limit', 'id', 'user_id', 'session_key_hash', 'deleted_at']);
  for (const key of query.keys()) if (!keys.has(key) || query.getAll(key).length !== 1) return false;
  if (method === 'DELETE' || method === 'PATCH') {
    if (!/^eq\.[a-f0-9-]{36}$/i.test(query.get('id') || '')) return false;
    if (method === 'DELETE' && !/^eq\.[a-f0-9-]{36}$/i.test(query.get('user_id') || '')) return false;
  }
  return true;
}

function publicCredential(key: string) {
  if (/^sb_publishable_[a-z0-9_-]+$/i.test(key)) return true;
  try {
    return (
      key.split('.').length === 3 &&
      JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'anon'
    );
  } catch {
    return false;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertPostRequest(req, res, 2_000_000)) return;
  const parsed = input.safeParse(req.body);
  if (!parsed.success || !allowed(parsed.data))
    return res.status(403).json({ error: 'Unsupported operation' });
  const { path, search, method, body, accept, prefer } = parsed.data;
  const bearer = req.headers.authorization;
  const exchange = path === '/auth/v1/token';
  if (!exchange && (!bearer || bearer.length > 8192 || !/^Bearer [\w.-]+$/.test(bearer))) {
    return res.status(401).json({ error: 'Sign in required' });
  }
  const key = getSupabasePublishableKeyServer();
  const url = getSupabaseUrlServer();
  if (!publicCredential(key) || !url.startsWith('https://'))
    return res.status(503).json({ error: 'Service unavailable' });

  try {
    // Elevated client is used only for rate limits. Supabase verifies the user's
    // bearer token and applies the original RLS rules on every data operation.
    const limiter = getSupabaseServiceClient();
    if (!limiter) throw new Error();
    const bucket = exchange
      ? 'token'
      : path.startsWith('/auth/v1/factors')
        ? 'mfa'
        : method === 'GET'
          ? 'read'
          : 'write';
    const ip = getClientIpHash(req, getRuntimeRateSalt());
    const caps = { token: 60, mfa: 30, read: 600, write: 240 };
    const rate = await enforcePersistentRateLimit(
      limiter,
      'gateway:' + bucket + ':' + ip,
      60,
      caps[bucket],
    );
    if (!rate.allowed)
      return sendRateLimitExceeded(res, rate.retryAfterSeconds, 'Please try again later.');
  } catch {
    return res.status(503).json({ error: 'Rate limiting unavailable' });
  }

  try {
    const endpoint = new URL(path, new URL(url).origin);
    endpoint.search = new URLSearchParams(search).toString();
    const headers = new Headers({ apikey: key, 'Content-Type': 'application/json' });
    if (!exchange && bearer) headers.set('Authorization', bearer);
    if (path.startsWith('/auth/')) headers.set('X-Supabase-Api-Version', '2024-01-01');
    if (accept === 'application/vnd.pgrst.object+json') headers.set('Accept', accept);
    const preferences = prefer
      ?.split(',')
      .map((x) => x.trim())
      .filter((x) =>
        ['resolution=merge-duplicates', 'return=representation', 'return=minimal'].includes(x),
      );
    if (preferences?.length) headers.set('Prefer', preferences.join(','));
    const response = await fetch(endpoint, {
      method,
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body ?? {}),
    });
    for (const name of ['retry-after', 'content-range', 'x-supabase-api-version']) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (response.status === 204) return res.status(204).end();
    const data = await response.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(response.status).end(data);
  } catch {
    res.status(502).json({ error: 'Service unavailable' });
  }
}
