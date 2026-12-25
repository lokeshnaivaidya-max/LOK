import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import {
  assertPostRequest,
  computeSessionBindingHash,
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

const bootstrapBody = z.object({
  userId: z.string().uuid(),
  sessionKeyHash: z.string().regex(/^[a-f0-9]{64}$/),
  includeConfig: z.boolean(),
}).strict();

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
const passkeyBase = '/auth/v1/passkeys';
const passkeyId = /^\/auth\/v1\/passkeys\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const passkeyOptionsBody = z.object({
  gotrue_meta_security: z.object({ captcha_token: tokenField.optional() }).strict().optional(),
}).strict();
const base64url = z.string().min(1).max(131072).regex(/^[A-Za-z0-9_-]+={0,2}$/);
const credentialCommon = {
  id: base64url,
  rawId: base64url,
  type: z.literal('public-key'),
  clientExtensionResults: z.record(z.string(), z.unknown()),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).nullish(),
};
const registrationBody = z.object({
  challenge_id: tokenField,
  credential: z.object({
    ...credentialCommon,
    response: z.object({
      clientDataJSON: base64url,
      attestationObject: base64url,
      // WebAuthn Level 3 native toJSON() may include these additional fields.
      authenticatorData: base64url.optional(),
      publicKey: base64url.nullish(),
      publicKeyAlgorithm: z.number().int().optional(),
      transports: z.array(z.string().max(32)).max(12).optional(),
    }).strict(),
  }).strict(),
}).strict();
const authenticationBody = z.object({
  challenge_id: tokenField,
  credential: z.object({
    ...credentialCommon,
    response: z.object({
      clientDataJSON: base64url,
      authenticatorData: base64url,
      signature: base64url,
      userHandle: base64url.nullish(),
    }).strict(),
  }).strict(),
}).strict();
const renamePasskeyBody = z.object({ friendly_name: z.string().trim().min(1).max(120) }).strict();

function isPasskeyAuthentication(path: string) {
  return path === passkeyBase + '/authentication/options' || path === passkeyBase + '/authentication/verify';
}

function allowedPasskey({ method, path, search, body }: z.infer<typeof input>): boolean {
  if (search || JSON.stringify(body ?? {}).length > 200_000) return false;
  if (path === passkeyBase + '/authentication/options') return method === 'POST' && passkeyOptionsBody.safeParse(body ?? {}).success;
  if (path === passkeyBase + '/authentication/verify') return method === 'POST' && authenticationBody.safeParse(body).success;
  if (path === passkeyBase + '/registration/options') return method === 'POST' && z.object({}).strict().safeParse(body ?? {}).success;
  if (path === passkeyBase + '/registration/verify') return method === 'POST' && registrationBody.safeParse(body).success;
  if (path === passkeyBase) return method === 'GET' && body === undefined;
  if (passkeyId.test(path)) return (method === 'PATCH' && renamePasskeyBody.safeParse(body).success) || (method === 'DELETE' && body === undefined);
  return false;
}


function allowed({ method, path, search, body }: z.infer<typeof input>): boolean {
  if (path === '/lok/v1/bootstrap') return method === 'POST' && search === '' && bootstrapBody.safeParse(body).success;
  if (path === '/auth/v1/token') {
    if (method !== 'POST') return false;
    if (search === '?grant_type=pkce') return pkceBody.safeParse(body).success;
    return search === '?grant_type=refresh_token' && refreshBody.safeParse(body).success;
  }
  if (path === '/auth/v1/logout')
    return method === 'POST' && ['', '?scope=global', '?scope=local', '?scope=others'].includes(search);
  if (path === passkeyBase || path.startsWith(passkeyBase + '/')) return allowedPasskey({ method, path, search, body });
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

/** Fixed, bounded startup query. Only the caller's verified JWT is used
 * for all six upstream reads; service-role credentials never read vault data.
 * No configuration is returned until auth, revocation and database MFA gates pass.
 */
async function bootstrapVault(
  res: VercelResponse, url: string, key: string, bearer: string,
  body: z.infer<typeof bootstrapBody>,
) {
  const request = async (path: string, query?: Record<string, string>, rpc = false) => {
    const target = new URL(path, new URL(url).origin);
    if (query) target.search = new URLSearchParams(query).toString();
    const response = await fetch(target, {
      method: rpc ? 'POST' : 'GET',
      headers: { apikey: key, Authorization: bearer, 'Content-Type': 'application/json', ...(path.startsWith('/auth/') ? { 'X-Supabase-Api-Version': '2024-01-01' } : {}) },
      redirect: 'error', signal: AbortSignal.timeout(12000),
      body: rpc ? '{}' : undefined,
    });
    if (!response.ok) throw new Error(response.status === 401 ? 'SESSION_INVALID' : 'BOOTSTRAP_FAILED');
    return response.json();
  };
  const own = { select: '*', user_id: 'eq.' + body.userId, limit: '2' };
  const oneRow = (value: unknown): Record<string, unknown> | null => {
    if (!Array.isArray(value) || value.length > 1) throw new Error('BOOTSTRAP_FAILED');
    if (!value.length) return null;
    if (!value[0] || typeof value[0] !== 'object' || Array.isArray(value[0])) throw new Error('BOOTSTRAP_FAILED');
    return value[0];
  };
  try {
    const [userData, active, assurance, existingRows, configRows, preferenceRows] = await Promise.all([
      request('/auth/v1/user'),
      request('/rest/v1/rpc/is_current_session_active', undefined, true),
      request('/rest/v1/rpc/user_satisfies_aal2', undefined, true),
      request('/rest/v1/user_sessions', { user_id: own.user_id, session_key_hash: 'eq.' + body.sessionKeyHash, select: 'id,revoked_at', limit: '2' }),
      body.includeConfig ? request('/rest/v1/vault_configs', own) : Promise.resolve([]),
      body.includeConfig ? request('/rest/v1/user_preferences', own) : Promise.resolve([]),
    ]);
    if (!userData || typeof userData !== 'object' || Array.isArray(userData)) throw new Error('BOOTSTRAP_FAILED');
    const user = userData as { id?: string; factors?: unknown[] };
    if (!user.id || user.id !== body.userId) return res.status(401).json({ error: 'Sign in required' });
    // Inspect the same token only after Supabase Auth accepted it.
    const token = bearer.slice('Bearer '.length);
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as { session_id?: string };
    if (!claims.session_id || computeSessionBindingHash({ id: user.id, sessionId: claims.session_id, bearerToken: token }) !== body.sessionKeyHash) {
      return res.status(401).json({ error: 'Session mismatch' });
    }
    if (active === false) return res.status(401).json({ error: 'Session revoked', code: 'session_revoked' });
    if (active !== true || typeof assurance !== 'boolean') throw new Error('BOOTSTRAP_FAILED');
    const factors = (Array.isArray(user.factors) ? user.factors : [])
      .filter((factor): factor is Record<string, unknown> => Boolean(factor && typeof factor === 'object' && (factor as Record<string, unknown>).status === 'verified' && (factor as Record<string, unknown>).factor_type === 'totp' && typeof (factor as Record<string, unknown>).id === 'string'))
      .map((factor: Record<string, unknown>) => ({
        id: factor.id,
        friendlyName: typeof factor.friendly_name === 'string' ? factor.friendly_name : undefined,
        createdAt: typeof factor.created_at === 'string' ? factor.created_at : undefined,
      }));
    if (!assurance) {
      if (!factors.length) throw new Error('BOOTSTRAP_FAILED');
      return res.status(200).json({ mfaRequired: true, factors });
    }
    const existing = oneRow(existingRows);
    if (existing?.revoked_at) return res.status(401).json({ error: 'Session revoked', code: 'session_revoked' });
    const config = oneRow(configRows);
    const preferences = oneRow(preferenceRows);
    if ((config && config.user_id !== user.id) || (preferences && preferences.user_id !== user.id)) throw new Error('BOOTSTRAP_FAILED');
    return res.status(200).json({ mfaRequired: false, factors, existing, config, preferences });
  } catch (error) {
    if (error instanceof Error && error.message === 'SESSION_INVALID') return res.status(401).json({ error: 'Sign in required' });
    return res.status(502).json({ error: 'Unable to verify your session. Please retry.' });
  }
}

async function querySessionGate(url: string, key: string, bearer: string, rpc: 'is_current_session_active' | 'user_satisfies_aal2'): Promise<boolean> {
  const result = await fetch(new URL('/rest/v1/rpc/' + rpc, new URL(url).origin), {
    method: 'POST',
    headers: { apikey: key, Authorization: bearer, 'Content-Type': 'application/json' },
    body: '{}', redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  if (!result.ok) throw new Error('Security check failed');
  const value = await result.json();
  if (typeof value !== 'boolean') throw new Error('Invalid security check');
  return value;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertPostRequest(req, res, 2_000_000)) return;
  const parsed = input.safeParse(req.body);
  if (!parsed.success || !allowed(parsed.data))
    return res.status(403).json({ error: 'Unsupported operation' });
  const { path, search, method, body, accept, prefer } = parsed.data;
  const bearer = req.headers.authorization;
  const exchange = path === '/auth/v1/token';
  const passkeyAuthentication = isPasskeyAuthentication(path);
  const passkeyManagement = !passkeyAuthentication && (path === passkeyBase || path.startsWith(passkeyBase + '/'));
  const publicAuth = exchange || passkeyAuthentication;
  const factorRequest = path === '/auth/v1/factors' || factor.test(path) || challenge.test(path);
  const revokeOthers = path === '/auth/v1/logout' && search !== '?scope=local';
  const requireAssurance = revokeOthers || passkeyManagement ||
    (factorRequest && (path === '/auth/v1/factors' || method === 'DELETE'));
  if (!publicAuth && (typeof bearer !== 'string' || bearer.length > 8192 || !/^Bearer [\w.-]+$/.test(bearer))) {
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
    const bucket = path === '/lok/v1/bootstrap' ? 'bootstrap' : exchange
      ? 'token'
      : passkeyAuthentication || passkeyManagement ? 'passkey'
      : path.startsWith('/auth/v1/factors')
        ? 'mfa'
        : method === 'GET'
          ? 'read'
          : 'write';
    const ip = getClientIpHash(req, getRuntimeRateSalt());
    const caps = { token: 60, passkey: 30, mfa: 30, read: 600, write: 240, bootstrap: 30 };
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

  if (path === '/lok/v1/bootstrap') return bootstrapVault(res, url, key, bearer!, bootstrapBody.parse(body));

  // MFA challenges must remain possible at AAL1; enrollment/removal and passkey
  // management require the existing assurance level. Revoked sessions cannot
  // manage factors or revoke other accounts' sessions.
  if (passkeyManagement || factorRequest || revokeOthers) {
    try {
      const [active, assurance] = await Promise.all([
        querySessionGate(url, key, bearer!, 'is_current_session_active'),
        requireAssurance ? querySessionGate(url, key, bearer!, 'user_satisfies_aal2') : Promise.resolve(true),
      ]);
      if (!active) return res.status(401).json({ error: 'Session revoked. Sign in again.', code: 'session_revoked' });
      if (!assurance) return res.status(403).json({ error: 'Complete two-factor authentication first.', code: 'mfa_required' });
    } catch {
      return res.status(503).json({ error: 'Unable to verify your security session.' });
    }
  }

  try {
    // The request supplies only a validated pathname and query. Construct the
    // authority exclusively from the configured backend, never via URL resolution
    // with a request-controlled string (even if the allowlist changes later).
    const endpoint = new URL(new URL(url).origin);
    endpoint.pathname = path;
    if (endpoint.pathname !== path) return res.status(403).json({ error: 'Unsupported operation' });
    endpoint.search = new URLSearchParams(search).toString();
    const headers = new Headers({ apikey: key, 'Content-Type': 'application/json' });
    if (!publicAuth && bearer) headers.set('Authorization', bearer);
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
    if (exchange && search === '?grant_type=refresh_token' && response.ok) {
      // The refresh token can outlive an app revocation. Do not release the
      // newly-issued access token until the same account/session passes RLS.
      const refreshed = JSON.parse(data) as { access_token?: unknown };
      if (typeof refreshed.access_token !== 'string' || !refreshed.access_token) {
        return res.status(502).json({ error: 'Invalid authentication response.' });
      }
      if (!(await querySessionGate(url, key, 'Bearer ' + refreshed.access_token, 'is_current_session_active'))) {
        return res.status(401).json({ error: 'Session revoked. Sign in again.', code: 'session_revoked' });
      }
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(response.status).end(data);
  } catch {
    res.status(502).json({ error: 'Service unavailable' });
  }
}
