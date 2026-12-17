import assert from 'node:assert/strict';
import test from 'node:test';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import handler from '../api/client-data.js';

async function call(path: string, method: string, authenticated = true) {
  const req = {
    method: 'POST',
    headers: authenticated ? { authorization: 'Bearer fixture.session.token' } : {},
    body: { method, path, search: '' },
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
