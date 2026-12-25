import assert from 'node:assert/strict';
import test from 'node:test';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import handler from '../api/client-data.js';

import { validateRequestOrigin } from '../api/_lib/securityServer.js';

async function call(path: string, method: string, authenticated = true, search = '', body?: object) {
  const req = {
    method: 'POST',
    headers: authenticated ? { authorization: 'Bearer fixture.session.token' } : {},
    body: { method, path, search, body },
  } as VercelRequest;
  let status = 0;
  const headers = new Map<string, string>();
  const res = {
    setHeader(name: string, value: string) {
      headers.set(name, value);
    },
    status(code: number) {
      status = code;
      return this;
    },
    json() {},
    end() {},
  } as unknown as VercelResponse;
  await handler(req, res);
  return { status, headers };
}

test('client data requires a session and restricts mutations', async () => {
  assert.equal((await call('/rest/v1/vault_items', 'GET', false)).status, 401);
  for (const path of ['/rest/v1/user_profiles', '/rest/v1/vault_configs', '/rest/v1/vault_items']) {
    assert.equal((await call(path, 'PATCH')).status, 403);
  }
  assert.equal((await call('/rest/v1/vault_items', 'DELETE')).status, 403);
  assert.equal((await call('/rest/v1/otp_challenges', 'GET')).status, 403);
});

test('rate limit checks are isolated from end-user data requests', async () => {
  const original = globalThis.fetch;
  const env = process.env;
  const key = 'sb_publishable_fixture';
  const server = 'sb_secret_fixture';
  const site = 'https://example.invalid';
  let blocked = false;
  let reads = 0;
  try {
    process.env = {
      ...env,
      NEXT_PUBLIC_SUPABASE_URL: site,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
      SUPABASE_SERVICE_ROLE_KEY: server,
    };
    globalThis.fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      if (String(input) === site + '/rest/v1/rpc/check_and_increment_rate_limit') {
        assert.equal(headers.get('apikey'), server);
        return Response.json([{ allowed: !blocked, retry_after_seconds: 13 }]);
      }
      assert.equal(String(input), site + '/rest/v1/vault_items');
      assert.equal(headers.get('apikey'), key);
      assert.equal(headers.get('authorization'), 'Bearer fixture.session.token');
      reads++;
      return Response.json([]);
    };
    assert.equal((await call('/rest/v1/vault_items', 'GET')).status, 200);
    blocked = true;
    const response = await call('/rest/v1/vault_items', 'GET');
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('Retry-After'), '13');
    globalThis.fetch = async () => Response.json({}, { status: 500 });
    assert.equal((await call('/rest/v1/vault_items', 'GET')).status, 503);
    assert.equal(reads, 1);
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});

test('production browser origins and non-browser callers', () => {
  const env = process.env;
  const valid = (headers: object) => validateRequestOrigin({
    headers: { host: 'lok-snowy.vercel.app', ...headers },
  } as VercelRequest);
  try {
    process.env = { ...env, VERCEL_ENV: 'production' };
    assert.ok(valid({}));
    assert.ok(valid({ origin: 'https://lok-snowy.vercel.app' }));
    assert.ok(valid({ referer: 'https://lok-snowy.vercel.app/vault' }));
    assert.ok(valid({ 'sec-fetch-site': 'same-origin' }));
    for (const origin of ['http://localhost:3000', 'http://lok-snowy.vercel.app',
      'https://other.invalid', 'null', '', ['https://lok-snowy.vercel.app']]) {
      assert.equal(valid({ origin }), false);
    }
    assert.equal(valid({ 'sec-fetch-site': 'same-site' }), false);
    assert.equal(valid({ 'sec-fetch-site': 'cross-site' }), false);
  } finally {
    process.env = env;
  }
});

test('token exchange validates the exact SDK payload before forwarding', async () => {
  const env = process.env;
  const original = globalThis.fetch;
  const exchange = (grant: string, body: object) =>
    call('/auth/v1/token', 'POST', false, '?grant_type=' + grant, body);
  const pkce = { auth_code: 'sample', code_verifier: 'fixture' };
  const refresh = { refresh_token: 'fixture' };
  const sent: unknown[] = [];
  let active = true;
  try {
    process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: 'https://example.invalid',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
      SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_fixture' };
    globalThis.fetch = async (url, init) => {
      if (String(url).endsWith('/check_and_increment_rate_limit'))
        return Response.json([{ allowed: true }]);
      if (String(url).endsWith('/is_current_session_active')) {
        assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer fixture.refreshed.token');
        return Response.json(active);
      }
      assert.equal(new Headers(init?.headers).has('authorization'), false);
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ access_token: "fixture.refreshed.token" });
    };
    assert.equal((await exchange('pkce', refresh)).status, 403);
    assert.equal((await exchange('refresh_token', { ...refresh, role: 'admin' })).status, 403);
    assert.equal((await exchange('pkce', { ...pkce, code_verifier: '' })).status, 403);
    assert.equal((await exchange('pkce', pkce)).status, 200);
    assert.equal((await exchange('refresh_token', refresh)).status, 200);
    assert.deepEqual(sent, [pkce, refresh]);
    active = false;
    assert.equal((await exchange('refresh_token', refresh)).status, 401);
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});

test('bootstrap batches bounded RLS reads with one limiter call and fails closed on auth, MFA, revocation, or malformed responses', async () => {
  const original = globalThis.fetch;
  const env = process.env;
  const { computeSessionBindingHash } = await import('../api/_lib/securityServer.js');
  const userId = '11111111-1111-4111-8111-111111111111';
  const sessionId = '22222222-2222-4222-8222-222222222222';
  const token = 'fixture.' + Buffer.from(JSON.stringify({ session_id: sessionId, aal: 'aal2' })).toString('base64url') + '.signature';
  const sessionKeyHash = computeSessionBindingHash({ id: userId, sessionId, bearerToken: token });
  const site = 'https://example.invalid';
  const key = 'sb_publishable_fixture', server = 'sb_secret_fixture';
  let calls: string[] = [];
  let rateCalls = 0;
  let active: boolean | null = true;
  let mfa = true;
  let verifiedUser = userId;
  let allowed = true;
  let badConfig = false;
  const run = async (body: object = { userId, sessionKeyHash, includeConfig: true }, auth = true) => {
    const req = { method: 'POST', headers: auth ? { authorization: 'Bearer ' + token } : {}, body: {
      method: 'POST', path: '/lok/v1/bootstrap', search: '', body,
    } } as VercelRequest;
    let status = 0; let data: any;
    const res = {
      setHeader() {}, status(code: number) { status = code; return this; },
      json(value: unknown) { data = value; }, end() {},
    } as unknown as VercelResponse;
    await handler(req, res);
    return { status, data };
  };
  try {
    process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: site, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SERVICE_ROLE_KEY: server };
    globalThis.fetch = async (url, init) => {
      const p = new URL(String(url));
      const headers = new Headers(init?.headers);
      if (p.pathname.endsWith('/check_and_increment_rate_limit')) {
        rateCalls++; assert.equal(headers.get('apikey'), server);
        return Response.json([{ allowed, retry_after_seconds: 20 }]);
      }
      assert.equal(headers.get('apikey'), key);
      assert.equal(headers.get('authorization'), 'Bearer ' + token);
      calls.push(p.pathname);
      switch (p.pathname) {
        case '/auth/v1/user': return Response.json({ id: verifiedUser, factors: [{ id: 'factor', status: 'verified', factor_type: 'totp' }] });
        case '/rest/v1/rpc/is_current_session_active': return Response.json(active);
        case '/rest/v1/rpc/user_satisfies_aal2': return Response.json(mfa);
        case '/rest/v1/user_sessions': assert.equal(p.searchParams.get('session_key_hash'), 'eq.' + sessionKeyHash); return Response.json([{ id:'session', revoked_at: null }]);
        case '/rest/v1/vault_configs': return Response.json([{ user_id: badConfig ? 'other' : userId, wrapped_vek: 'encrypted-test' }]);
        case '/rest/v1/user_preferences': return Response.json([{ user_id: userId, theme: 'light' }]);
        default: throw new Error('Unexpected bootstrap path');
      }
    };
    const success = await run();
    assert.equal(success.status, 200);
    assert.equal(success.data.config.wrapped_vek, 'encrypted-test');
    assert.equal(rateCalls, 1);
    assert.equal(calls.length, 6);
    calls = [];
    assert.equal((await run({ userId, sessionKeyHash, includeConfig: false })).status, 200);
    assert.equal(calls.length, 4);
    mfa = false;
    const challenge = await run();
    assert.equal(challenge.status, 200);
    assert.equal(challenge.data.mfaRequired, true);
    assert.equal(challenge.data.config, undefined);
    assert.equal(challenge.data.existing, undefined);
    mfa = true;
    active = false;
    const revoked = await run();
    assert.equal(revoked.status, 401);
    assert.equal(revoked.data.code, 'session_revoked');
    assert.equal(revoked.data.config, undefined);
    active = null;
    assert.equal((await run()).status, 502);
    active = true;
    verifiedUser = 'other';
    assert.equal((await run()).status, 401);
    verifiedUser = userId;
    badConfig = true;
    assert.equal((await run()).status, 502);
    badConfig = false;
    assert.equal((await run({ userId, sessionKeyHash, includeConfig: true, path: '/rest/v1/otp_challenges' })).status, 403);
    assert.equal((await run({ userId, sessionKeyHash: 'x', includeConfig: true })).status, 403);
    assert.equal((await run(undefined, false)).status, 401);
    allowed = false;
    calls = [];
    assert.equal((await run()).status, 429);
    assert.equal(calls.length, 0);
  } finally { process.env = env; globalThis.fetch = original; }
});

test('passkey gateway allows only SDK ceremonies and current-account management, keeps API keys private, and checks MFA/revocation', async () => {
  const original = globalThis.fetch;
  const env = process.env;
  const site = 'https://example.invalid';
  const key = 'sb_publishable_fixture';
  const server = 'sb_secret_fixture';
  const base = '/auth/v1/passkeys';
  const id = '11111111-1111-4111-8111-111111111111';
  const common = { id:'credential-id', rawId:'credential-id', type:'public-key', clientExtensionResults:{} };
  const registration = {
    challenge_id:'test-challenge',
    credential: {...common, authenticatorAttachment:'platform', response:{
      clientDataJSON:'Y2xpZW50', attestationObject:'YXR0ZXN0', publicKeyAlgorithm:-7, transports:['internal'],
    }},
  };
  const authentication = {
    challenge_id:'test-challenge',
    credential: {...common, response:{
      clientDataJSON:'Y2xpZW50', authenticatorData:'YXV0aA', signature:'c2ln', userHandle:'dXNlcg',
    }},
  };
  let active: unknown = true;
  let assurance: unknown = true;
  let allowed = true;
  let calls: Array<{path:string; method:string; bearer:string|null; body:unknown}> = [];
  try {
    process.env = {...env, NEXT_PUBLIC_SUPABASE_URL:site,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key, SUPABASE_SERVICE_ROLE_KEY:server};
    globalThis.fetch = async (input, init) => {
      const pathname = new URL(String(input)).pathname;
      const headers = new Headers(init?.headers);
      if (pathname.endsWith('/check_and_increment_rate_limit')) {
        assert.equal(headers.get('apikey'), server);
        assert.match(String(init?.body), /gateway:passkey:/);
        return Response.json([{allowed, retry_after_seconds:9}]);
      }
      assert.equal(headers.get('apikey'), key);
      assert.ok(!String(init?.body).includes(server));
      const bearer = headers.get('authorization');
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({path:pathname, method:String(init?.method), bearer, body});
      switch (pathname) {
        case '/rest/v1/rpc/is_current_session_active':
          assert.equal(bearer,'Bearer fixture.session.token');
          return Response.json(active);
        case '/rest/v1/rpc/user_satisfies_aal2':
          assert.equal(bearer,'Bearer fixture.session.token');
          return Response.json(assurance);
        case base + '/authentication/options':
        case base + '/authentication/verify':
          assert.equal(bearer, null);
          return Response.json({});
        default:
          assert.equal(bearer,'Bearer fixture.session.token');
          return init?.method === 'DELETE' ? new Response(null,{status:204}) : Response.json({});
      }
    };

    // Only the two exact public sign-in endpoints omit an existing bearer.
    assert.equal((await call(base + '/authentication/options','POST',false,'',{gotrue_meta_security:{}})).status,200);
    assert.equal((await call(base + '/authentication/verify','POST',false,'',authentication)).status,200);
    assert.equal(calls.length,2);
    assert.deepEqual(calls[1].body, authentication);
    assert.equal((await call(base + '/registration/options','POST',false,'',{})).status,401);
    assert.equal((await call(base,'GET',false)).status,401);
    assert.equal((await call(base + '/' + id,'DELETE',false)).status,401);

    for (const [path, method, body, search] of [
      [base + '/authentication/verify','POST',{challenge_id:'abc',credential:{}},''],
      [base + '/authentication/verify','POST',{...authentication, role:'admin'},''],
      [base + '/authentication/options','POST',{email:'victim@example.com'},''],
      [base + '/authentication/options','POST',{},'?user_id=other'],
      [base + '/authentication/options','GET',undefined,''],
      [base + '/registration/verify','POST',authentication,''],
      [base + '/registration/options','POST',{user_id:id},''],
      [base + '/' + id,'PATCH',{friendly_name:'',user_id:id},''],
      [base + '/' + id,'PATCH',{friendly_name:'x'.repeat(121)},''],
      [base + '/unknown','DELETE',undefined,''],
      ['/auth/v1/admin/users/' + id + '/passkeys','GET',undefined,''],
    ] as const) {
      assert.equal((await call(path,method,true,search,body)).status,403);
    }
    assert.equal(calls.length,2);

    calls = [];
    assert.equal((await call(base + '/registration/options','POST',true,'',{})).status,200);
    assert.equal((await call(base + '/registration/verify','POST',true,'',registration)).status,200);
    assert.equal((await call(base,'GET')).status,200);
    assert.equal((await call(base + '/' + id,'PATCH',true,'',{friendly_name:'Work laptop'})).status,200);
    assert.equal((await call(base + '/' + id,'DELETE')).status,204);
    assert.equal(calls.filter(c => c.path.startsWith(base)).length,5);
    assert.equal(calls.filter(c => c.path.endsWith('/is_current_session_active')).length,5);
    assert.equal(calls.filter(c => c.path.endsWith('/user_satisfies_aal2')).length,5);

    calls = []; active = false;
    assert.equal((await call(base + '/registration/options','POST',true,'',{})).status,401);
    assert.ok(calls.every(c => c.path.startsWith('/rest/')));
    calls = []; active = true; assurance = false;
    assert.equal((await call(base + '/' + id,'DELETE')).status,403);
    assert.ok(calls.every(c => c.path.startsWith('/rest/')));
    calls = []; assurance = null;
    assert.equal((await call(base,'GET')).status,503);
    assert.ok(calls.every(c => c.path.startsWith('/rest/')));
    calls = []; allowed = false;
    assert.equal((await call(base + '/authentication/options','POST',false,'',{})).status,429);
    assert.equal(calls.length,0);
  } finally { process.env = env; globalThis.fetch = original; }
});

test('gateway rejects URL authority changes and noncanonical paths before any network access', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error('Unexpected network call'); };
    for (const path of [
      'https://example.invalid/rest/v1/vault_items', '//example.invalid/rest/v1/vault_items',
      '/rest/v1/../vault_items', '/rest/v1/%2e%2e/vault_items',
      '/rest/v1/vault_items?select=*', '/rest/v1/vault_items#fragment',
    ]) assert.equal((await call(path, 'GET')).status, 403);
  } finally { globalThis.fetch = original; }
});
