import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient, AuthPKCECodeVerifierMissingError, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { canPersistOAuth, completeOAuthCallback, isOAuthCallbackLocation } from '../src/lib/supabase/oauthCallback';

const origin = 'https://lok-snowy.vercel.app';
const callback = (search = '') => new URL('/auth/callback' + search, origin);
type Auth = Pick<SupabaseClient['auth'], 'exchangeCodeForSession' | 'getSession'>;
const fixture = { access_token: 'fixture', refresh_token: 'fixture', user: { id: 'fixture-user' } } as Session;

test('recognizes both canonical and fallback OAuth returns, not ordinary landing visits', () => {
  assert.ok(isOAuthCallbackLocation('/auth/callback', '', ''));
  assert.ok(isOAuthCallbackLocation('/', '?code=one-time-code', ''));
  assert.ok(isOAuthCallbackLocation('/auth', '?error=access_denied', ''));
  assert.ok(isOAuthCallbackLocation('/', '', '#error_code=access_denied'));
  assert.ok(isOAuthCallbackLocation('/', '', '#access_token=unexpected'));
  assert.equal(isOAuthCallbackLocation('/', '?utm_source=example', '#features'), false);
});

test('explicitly exchanges a callback code once, using its flow ID when available', async () => {
  let exchanges = 0;
  const auth = {
    exchangeCodeForSession: async (code, options) => {
      exchanges++;
      assert.equal(code, 'single-use-code');
      assert.equal(options?.flowId, 'fixture-flow');
      return { data: { session: fixture, user: fixture.user }, error: null };
    },
    getSession: async () => { throw new Error('Must not fall back to a previous session'); },
  } satisfies Auth;
  assert.equal(await completeOAuthCallback(auth, callback('?code=single-use-code&sb_flow_id=fixture-flow')), fixture);
  assert.equal(exchanges, 1);
});

test('a failed or missing PKCE verifier cannot fall back to a different account', async () => {
  let restored = false;
  const auth = {
    exchangeCodeForSession: async () => ({
      data: { session: null, user: null },
      error: new AuthPKCECodeVerifierMissingError(),
    }),
    getSession: async () => { restored = true; return { data: { session: fixture }, error: null }; },
  } satisfies Auth;
  await assert.rejects(completeOAuthCallback(auth, callback('?code=missing-verifier')), /same tab/);
  assert.equal(restored, false);
});

test('handles provider errors or unexpected implicit tokens without redeeming anything', async () => {
  const auth = {
    exchangeCodeForSession: async () => { throw new Error('unexpected exchange'); },
    getSession: async () => { throw new Error('unexpected session lookup'); },
  } satisfies Auth;
  await assert.rejects(completeOAuthCallback(auth, callback('?error=access_denied')), /provider did not complete/);
  await assert.rejects(completeOAuthCallback(auth, callback('#access_token=unexpected')), /same tab/);
});

test('clean callback reload restores a persisted session, or produces a clear retry message', async () => {
  let current: Session | null = fixture;
  const auth = {
    exchangeCodeForSession: async () => { throw new Error('unexpected exchange'); },
    getSession: async () => current ? { data: { session: current }, error: null } : { data: { session: null }, error: null },
  } satisfies Auth;
  assert.equal(await completeOAuthCallback(auth, callback()), fixture);
  current = null;
  await assert.rejects(completeOAuthCallback(auth, callback()), /same tab/);
});

test('storage check is non-destructive and identifies blocked storage', () => {
  const data = new Map([['sb-project-auth-token', 'previous-session']]);
  const storage = { setItem: (k: string, v: string) => { data.set(k, v); }, getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { data.delete(k); } };
  assert.equal(canPersistOAuth(storage), true);
  assert.deepEqual([...data], [['sb-project-auth-token', 'previous-session']]);
  assert.equal(canPersistOAuth({ ...storage, setItem: () => { throw new Error('blocked'); } }), false);
  assert.equal(canPersistOAuth({ ...storage, setItem: () => {} }), false);
});

test('real Supabase SDK PKCE exchange saves a session across separate document clients without a second code exchange', async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
  const user = { id: 'fixture-user', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const payload = Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.' + payload + '.signature';
  let exchanges = 0;
  const fetchMock: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'https://fixture.supabase.co/auth/v1/token?grant_type=pkce');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.auth_code, 'mock-code');
    assert.ok(typeof body.code_verifier === 'string' && body.code_verifier.length >= 43);
    exchanges++;
    return Response.json({ access_token: jwt, refresh_token: 'mock-refresh', token_type: 'bearer', expires_in: 3600, user });
  };
  const makeClient = () => createClient('https://fixture.supabase.co', 'fixture-key', {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storage },
    global: { fetch: fetchMock },
  });
  const start = makeClient();
  const redirect = await start.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback().href, skipBrowserRedirect: true } });
  assert.equal(redirect.error, null);
  assert.ok(redirect.data.url?.includes('code_challenge='));
  const returned = makeClient();
  const session = await completeOAuthCallback(returned.auth, callback('?code=mock-code'));
  assert.equal(session.user.id, user.id);
  const reload = makeClient();
  assert.equal((await completeOAuthCallback(reload.auth, callback())).user.id, user.id);
  assert.equal(exchanges, 1);
});
