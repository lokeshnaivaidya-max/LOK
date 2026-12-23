import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ANSWERS, SECURITY_WHITEPAPER_URL, PUBLIC_SOURCE_URL, STEPS } from '../src/lib/seo/home';
import { renderPublicRouteBodyHtml } from '../src/lib/seo/seoGenerators';

test('recovery and account-access explanations are visible by default and remain distinct', () => {
  const html = renderPublicRouteBodyHtml('/');
  assert.equal((html.match(/<details open>/g) ?? []).length, ANSWERS.length);
  assert.equal(STEPS.length, 3);
  assert.match(html, /email code alone cannot unlock the vault/i);
  assert.match(html, /lose your passphrase and all recovery options/i);
  assert.match(html, /signing in alone does not decrypt them/i);
  assert.ok(html.includes(SECURITY_WHITEPAPER_URL));
  assert.ok(html.includes(PUBLIC_SOURCE_URL));
  assert.ok(html.includes('/help#vault-preview'));
});

test('security whitepaper is linked and states its implementation limitations', () => {
  const html = renderPublicRouteBodyHtml('/security');
  const doc = readFileSync('docs/SECURITY_WHITEPAPER.md', 'utf8');
  assert.ok(html.includes(SECURITY_WHITEPAPER_URL));
  assert.match(doc, /AES-256-GCM/);
  assert.match(doc, /PBKDF2-HMAC-SHA256/);
  assert.match(doc, /600,000/);
  assert.match(doc, /HKDF-SHA256/);
  assert.match(doc, /not undergone an independent third-party cryptographic security audit/);
  assert.match(doc, /not an open-source license/);
});

test('public vault preview uses the production list and detail in read-only mode with no live service access', () => {
  const code = readFileSync('src/components/help/VaultPreview.tsx', 'utf8');
  assert.match(code, /<CredentialList/);
  assert.match(code, /<CredentialDetail/);
  assert.match(code, /demo-not-a-real-api-key/);
  assert.equal((code.match(/\breadOnly\b/g) ?? []).length, 2);
  assert.doesNotMatch(code, /supabase|localStorage|sessionStorage|fetch\(/i);
  const help = renderPublicRouteBodyHtml('/help');
  assert.match(help, /id="vault-preview"/);
});
