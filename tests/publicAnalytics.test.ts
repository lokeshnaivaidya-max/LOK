import test from 'node:test';
import assert from 'node:assert/strict';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handlePublicAnalytics, parseAnalyticsInput, buildMeasurementEvent } from '../api/public-analytics';
import { PRODUCTION_ANALYTICS_ORIGIN, GA_MEASUREMENT_ID } from '../src/lib/privacy/analyticsRoutes';

const documentId = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const secret = 'fixture-only-api-secret';
const env = { VERCEL_ENV: 'production', LOK_GA4_API_SECRET: secret };
const sample = { path: '/help', documentId };
function fixture(overrides: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const req = {
    method: 'POST',
    headers: { host: 'lok-snowy.vercel.app', origin: PRODUCTION_ANALYTICS_ORIGIN,
      'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...headers },
    body: sample, ...overrides,
  } as unknown as VercelRequest;
  const state = { status: 0, body: undefined as unknown, headers: {} as Record<string, unknown> };
  const res = {
    setHeader(name: string, value: unknown) { state.headers[name.toLowerCase()] = value; return res; },
    status(code: number) { state.status = code; return res; },
    json(body: unknown) { state.body = body; return res; },
    end() { return res; },
  } as unknown as VercelResponse;
  return { req, res, state };
}

test('analytics endpoint rejects every non-public path, URL component and extra field', () => {
  for (const path of ['/vault', '/vault/123', '/generator', '/auth', '/auth/callback', '/settings',
    '/onboarding', '/help?code=secret', '/help#secret', 'https://evil.example/', '/help/', '/%68elp']) {
    assert.equal(parseAnalyticsInput({ path, documentId }), null);
  }
  assert.equal(parseAnalyticsInput({ ...sample, userId: 'secret' }), null);
  assert.equal(parseAnalyticsInput({ ...sample, referrer: 'https://secret.example' }), null);
  assert.equal(parseAnalyticsInput({ ...sample, documentId: 'not-a-random-id' }), null);
  assert.deepEqual(parseAnalyticsInput(sample), sample);
});

test('GA payload uses canonical metadata and purpose-specific pseudonym only', () => {
  const input = parseAnalyticsInput(sample)!;
  const event = buildMeasurementEvent(input, secret);
  assert.equal(event.events[0].params.page_location, PRODUCTION_ANALYTICS_ORIGIN + '/help');
  assert.deepEqual(event.consent, { ad_user_data: 'DENIED', ad_personalization: 'DENIED' });
  assert.notEqual(event.client_id, documentId);
  assert.match(event.client_id, /^\d+\.\d+$/);
  assert.doesNotMatch(JSON.stringify(event), /api-secret|user_id|user_agent|ip_override|page_referrer|access_token/);
  assert.deepEqual(event, buildMeasurementEvent(input, secret));
  assert.notEqual(event.client_id, buildMeasurementEvent(input, 'other-secret').client_id);
});

test('production endpoint fails closed for credentials, preview, cross-origin, invalid payloads or missing secret', async () => {
  const fetchImpl: typeof fetch = async () => { assert.fail('must not contact Google'); };
  const rateLimit = async () => { assert.fail('must not consume rate limit'); };
  for (const [headers, body, environment, expected] of [
    [{ origin: 'https://evil.example' }, sample, env, 403],
    [{ host: 'preview.vercel.app' }, sample, env, 403],
    [{ 'sec-fetch-site': 'cross-site' }, sample, env, 403],
    [{ cookie: 'secret-auth=session' }, sample, env, 403],
    [{ authorization: 'Bearer secret' }, sample, env, 403],
    [{}, sample, { ...env, VERCEL_ENV: 'preview' }, 403],
    [{}, { ...sample, path: '/vault' }, env, 400],
    [{}, sample, { ...env, LOK_GA4_API_SECRET: '' }, 503],
  ] as const) {
    const { req, res, state } = fixture({ body }, headers);
    await handlePublicAnalytics(req, res, { env: environment, fetchImpl, rateLimit });
    assert.equal(state.status, expected);
    assert.match(String(state.headers['cache-control']), /no-store/);
  }
});

test('analytics gateway uses independent persistent limits, fixed destination, no forwarded headers or secret-bearing errors', async () => {
  const { req, res, state } = fixture({}, { 'x-vercel-forwarded-for': '203.0.113.222', 'user-agent': 'private-browser' });
  const buckets: string[] = [];
  await handlePublicAnalytics(req, res, {
    env,
    rateLimit: async (key) => { buckets.push(key); return { allowed: true, retryAfterSeconds: 0 }; },
    fetchImpl: async (url, init) => {
      const target = new URL(String(url));
      assert.equal(target.origin + target.pathname, 'https://www.google-analytics.com/mp/collect');
      assert.equal(target.searchParams.get('measurement_id'), GA_MEASUREMENT_ID);
      assert.equal(target.searchParams.get('api_secret'), secret);
      assert.deepEqual(init?.headers, { 'Content-Type': 'application/json' });
      assert.doesNotMatch(String(init?.body), /203\.0\.113\.222|private-browser|fixture-only-api-secret|c56a4180/);
      assert.equal(init?.redirect, 'error');
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(state.status, 204);
  assert.equal(buckets.length, 2);
  assert.match(buckets[0], /^analytics:ip:[a-f0-9]{64}$/);
  assert.equal(buckets[1], 'analytics:global');
  const limited = fixture();
  await handlePublicAnalytics(limited.req, limited.res, {
    env, rateLimit: async () => ({ allowed: false, retryAfterSeconds: 15 }),
    fetchImpl: async () => assert.fail('rate-limited'),
  });
  assert.equal(limited.state.status, 429);
  assert.equal(String(limited.state.headers['retry-after']), '15');
  const failed = fixture();
  await handlePublicAnalytics(failed.req, failed.res, {
    env, rateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
    fetchImpl: async () => { throw new Error(secret); },
  });
  assert.equal(failed.state.status, 503);
  assert.doesNotMatch(JSON.stringify(failed.state.body), /fixture-only-api-secret/);
});
