import test from 'node:test';
import assert from 'node:assert/strict';
import { getRuntimeRateSalt, hmacSha256Hex, verifySupabaseBearerUser, validateRequestOrigin, enforcePersistentRateLimit } from '../api/_lib/securityServer.js';
import type { VercelRequest } from '@vercel/node';

test('rate-limit fallback is deterministic for server instances without OTP configuration', () => {
  const original = process.env;
  try {
    process.env = { ...original, LOK_OTP_HMAC_SECRET: '', LOK_RATE_LIMIT_HMAC_SECRET: '', SUPABASE_SERVICE_ROLE_KEY: 'test-only-service-secret' };
    assert.equal(getRuntimeRateSalt(), hmacSha256Hex('test-only-service-secret', 'lok:rate-limit:v1'));
    assert.notEqual(getRuntimeRateSalt(), process.env.SUPABASE_SERVICE_ROLE_KEY);
    process.env.LOK_RATE_LIMIT_HMAC_SECRET = 'dedicated-test-only-secret-32-bytes';
    assert.equal(getRuntimeRateSalt(), process.env.LOK_RATE_LIMIT_HMAC_SECRET);
  } finally { process.env = original; }
});

test('deployed origin checks do not trust a caller-supplied Host header', () => {
  const original = process.env;
  try {
    process.env = { ...original, VERCEL_ENV: 'production' };
    assert.equal(validateRequestOrigin({ headers: { host: 'evil.invalid', origin: 'https://evil.invalid' } } as VercelRequest), false);
    assert.equal(validateRequestOrigin({ headers: { host: 'lok-snowy.vercel.app', origin: 'https://lok-snowy.vercel.app' } } as VercelRequest), true);
  } finally { process.env = original; }
});

test('bearer verification rejects ambiguous credentials and upstream failures without forwarding a redirect', async () => {
  const original = process.env;
  try {
    process.env = { ...original, NEXT_PUBLIC_SUPABASE_URL: 'https://example.invalid', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture' };
    const unreachable: typeof fetch = async () => { throw new Error('network unavailable'); };
    assert.equal(await verifySupabaseBearerUser(['Bearer first', 'Bearer second'], async () => { assert.fail('must not fetch'); }), null);
    assert.equal(await verifySupabaseBearerUser('Bearer test.token.value', unreachable), null);
    assert.equal(await verifySupabaseBearerUser('Bearer test.token.value', async (_input, init) => {
      assert.equal(init?.redirect, 'error');
      assert.ok(init?.signal);
      return new Response('malformed JSON');
    }), null);
  } finally { process.env = original; }
});

test('malformed rate limiter responses fail closed', async () => {
  await assert.rejects(enforcePersistentRateLimit({ rpc: async () => ({ data: [{ allowed: 'false' }], error: null }) } as never, 'fixture', 60, 10));
  assert.equal((await enforcePersistentRateLimit({ rpc: async () => ({ data: [{ allowed: false, retry_after_seconds: 5 }], error: null }) } as never, 'fixture', 60, 10)).allowed, false);
});
