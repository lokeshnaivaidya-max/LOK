import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { secondsUntil, retryAfterSeconds } from '../src/lib/security/requestTiming';
import { installInstructions, getInstallState, promptInstall } from '../src/lib/pwa/install';

test('OTP countdown uses an absolute deadline, including when backgrounded', () => {
  assert.equal(secondsUntil(60_000, 0), 60);
  assert.equal(secondsUntil(60_000, 37_501), 23);
  assert.equal(secondsUntil(60_000, 60_001), 0);
  assert.equal(secondsUntil(NaN, 0), 0);
});
test('server retry-after accepts only positive finite delays', () => {
  assert.equal(retryAfterSeconds(77), 77);
  assert.equal(retryAfterSeconds('60'), 60);
  for (const bad of [0, -1, '', null, 'foo', Infinity]) assert.equal(retryAfterSeconds(bad), undefined);
});
test('install guide is device-specific and degrades safely without an install event', async () => {
  assert.match(installInstructions('iPhone'), /Safari.*Add to Home Screen/);
  assert.match(installInstructions('Macintosh', 5), /Safari/);
  assert.match(installInstructions('Android'), /Install app/);
  assert.match(installInstructions('Windows Chrome'), /Chrome or Edge/);
  assert.equal(getInstallState(), 'manual');
  assert.equal(await promptInstall(), 'unavailable');
});
test('extension credential bridge no longer ships', () => {
  assert.equal(fs.existsSync('extension'), false);
  assert.equal(fs.existsSync('src/lib/extension/vaultBridge.ts'), false);
  assert.doesNotMatch(fs.readFileSync('src/App.tsx', 'utf8'), /installVaultBridge|vaultBridge/);
});
test('PWA still limits service worker to public network-only navigation', () => {
  const worker = fs.readFileSync('public/sw.js', 'utf8');
  assert.match(worker, /url\.pathname !== '\/'/);
  assert.doesNotMatch(worker, /caches\.(open|put|match)/);
  const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
});

test('OTP client respects server retry-after and rejects malformed challenge responses', async () => {
  const { requestOtpChallengeApi, verifyOtpChallengeApi, ApiRequestError } = await import('../src/lib/supabase/sessionManager');
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Wait before resending.', retryAfterSeconds: 77 }), { status: 429 });
    await assert.rejects(requestOtpChallengeApi('fictional-token', 'vault_recovery'), error =>
      error instanceof ApiRequestError && error.status === 429 && error.retryAfter === 77);
    globalThis.fetch = async () => new Response(JSON.stringify({ expiresAt: '2027-01-01T00:00:00Z' }), { status: 200 });
    await assert.rejects(requestOtpChallengeApi('fictional-token', 'vault_recovery'), /invalid code request/);
    await assert.rejects(verifyOtpChallengeApi('fictional-token', { challengeId: 'fake', purpose: 'vault_recovery', code: '123456' }), /invalid authorization/);
  } finally {
    globalThis.fetch = original;
  }
});
