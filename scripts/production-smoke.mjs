import assert from 'node:assert/strict';

const origin = 'https://lok-snowy.vercel.app';
async function request(path, status = 200) {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, status, path);
  return response;
}
const home = await request('/');
assert.match(home.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
assert.doesNotMatch(home.headers.get('content-security-policy') || '', /googletagmanager|google-analytics/);
assert.match(home.headers.get('strict-transport-security') || '', /max-age=/);
assert.match(await home.text(), /L\.O\.K|LOK/);

for (const route of ['/auth', '/auth/callback', '/vault']) {
  const response = await request(route);
  assert.match(response.headers.get('cache-control') || '', /no-store/, route);
  assert.match(response.headers.get('x-robots-tag') || '', /noindex/, route);
}

const sitemap = await request('/sitemap.xml');
const sitemapText = await sitemap.text();
assert.match(sitemapText, /<loc>https:\/\/lok-snowy\.vercel\.app\/<\/loc>/);
assert.doesNotMatch(sitemapText, /<loc>https:\/\/lok-snowy\.vercel\.app\/(?:auth|vault|api|settings|onboarding)(?:[\/<]|$)/);
const security = await request('/.well-known/security.txt');
const securityText = await security.text();
assert.match(securityText, /Contact: mailto:lokvaultsafe@gmail\.com/);
const expires = securityText.match(/^Expires: (.+)$/m)?.[1];
assert.ok(expires && Date.parse(expires) > Date.now(), 'security.txt contact must be current');
await request('/lok-monitoring-nonexistent-route', 404);

// No real authentication, vault reads, credential submission, or email sending.
const denied = await fetch(origin + '/api/client-data', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ method: 'GET', path: '/rest/v1/vault_items', search: '' }),
  signal: AbortSignal.timeout(15000),
});
assert.equal(denied.status, 401, 'Unauthenticated vault access must be rejected');

// Inert requests, without credentials, user IDs or recipients. Do not stress
// rate limits or invoke any authorized production mutation.
function privateResponse(response, route) {
  assert.match(response.headers.get('cache-control') || '', /no-store/, route);
  assert.match(response.headers.get('x-robots-tag') || '', /noindex/, route);
}
privateResponse(denied, 'client-data');
for (const route of ['vault-config', 'delete-account', 'otp-request', 'otp-verify', 'send-email', 'recovery-complete', 'indexnow']) {
  const rejected = await fetch(origin + '/api/' + route, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/json' },
    body: '{}', signal: AbortSignal.timeout(15000),
  });
  assert.equal(rejected.status, 401, route + ' must reject an unauthenticated request');
  privateResponse(rejected, route);
}
const wrongMethod = await request('/api/delete-account', 405);
privateResponse(wrongMethod, 'delete-account GET');
const foreignVault = await fetch(origin + '/api/client-data', {
  method: 'POST', redirect: 'manual',
  headers: { 'Content-Type': 'application/json', Origin: 'https://invalid.example' },
  body: JSON.stringify({ method: 'GET', path: '/rest/v1/vault_items', search: '' }),
  signal: AbortSignal.timeout(15000),
});
assert.equal(foreignVault.status, 403, 'Cross-origin vault request must be rejected');
privateResponse(foreignVault, 'cross-origin client-data');
// cleanUrls can redirect a .html verification resource to its same-origin
// extensionless route. Check that exact target rather than following arbitrary redirects.
let verification = await fetch(origin + '/googlea358316a63c0abd7.html', {
  redirect: 'manual', signal: AbortSignal.timeout(15000),
});
if ([301, 302, 307, 308].includes(verification.status)) {
  const target = new URL(verification.headers.get('location') || '', origin);
  assert.equal(target.href, origin + '/googlea358316a63c0abd7');
  verification = await request(target.pathname);
}
assert.equal(verification.status, 200);
assert.match(await verification.text(), /google-site-verification: googlea358316a63c0abd7.html/);
const analyticsDenied = await fetch(origin + '/api/public-analytics', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://invalid.example' },
  body: JSON.stringify({ path: '/vault', documentId: 'c56a4180-65aa-42ec-a945-5fd21dec0538' }),
  signal: AbortSignal.timeout(15000),
});
assert.equal(analyticsDenied.status, 403, 'Cross-origin analytics requests must be rejected, no events emitted');
console.log('Public production smoke checks passed.');
