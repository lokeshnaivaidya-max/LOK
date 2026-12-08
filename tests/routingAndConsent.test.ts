import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizePath } from '../src/hooks/useRouter';
import {
  COOKIE_CONSENT_STORAGE_KEY,
  OPTIONAL_DEMO_PREF_KEY,
  createDefaultConsentState,
  readCookieConsent,
  saveCookieConsent,
} from '../src/lib/privacy/cookieConsent';

test('normalizePath resolves legal, support, error, and auth routes and sends unknown URLs to 404', () => {
  assert.equal(normalizePath('/'), '/');
  assert.equal(normalizePath('/auth'), '/auth');
  assert.equal(normalizePath('/auth/callback/'), '/auth/callback');
  assert.equal(normalizePath('/vault'), '/vault');
  assert.equal(normalizePath('/privacy'), '/privacy');
  assert.equal(normalizePath('/terms/'), '/terms');
  assert.equal(normalizePath('/cookies'), '/cookies');
  assert.equal(normalizePath('/disclaimer'), '/disclaimer');
  assert.equal(normalizePath('/acceptable-use/'), '/acceptable-use');
  assert.equal(normalizePath('/security'), '/security');
  assert.equal(normalizePath('/help'), '/help');
  assert.equal(normalizePath('/help/'), '/help');
  assert.equal(normalizePath('/contact'), '/contact');
  assert.equal(normalizePath('/403'), '/403');
  assert.equal(normalizePath('/offline'), '/offline');
  assert.equal(normalizePath('/does-not-exist'), '/not-found');
  assert.equal(normalizePath('/random/nested/page'), '/not-found');
});

test('cookie consent defaults strictly prohibit analytics/marketing and preserve PKCE/auth storage when rejecting optional', () => {
  const store = new Map<string, string>();
  store.set('sb-project-auth-token', 'pkce-session-token');
  store.set('sb-project-auth-token-code-verifier', 'pkce-verifier-value');
  store.set(OPTIONAL_DEMO_PREF_KEY, 'enabled');

  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };

  try {
    const initial = createDefaultConsentState();
    assert.equal(initial.decided, false);
    assert.equal(initial.categories.necessary, true);
    assert.equal(initial.categories.analytics, false);
    assert.equal(initial.categories.marketing, false);

    const rejected = saveCookieConsent(false);
    assert.equal(rejected.decided, true);
    assert.equal(rejected.categories.necessary, true);
    assert.equal(rejected.categories.functional, false);
    assert.equal(rejected.categories.analytics, false);
    assert.equal(rejected.categories.marketing, false);

    // Optional key cleaned, Supabase auth + PKCE verifier strictly preserved
    assert.equal(store.has(OPTIONAL_DEMO_PREF_KEY), false);
    assert.equal(store.get('sb-project-auth-token'), 'pkce-session-token');
    assert.equal(store.get('sb-project-auth-token-code-verifier'), 'pkce-verifier-value');

    const accepted = saveCookieConsent(true);
    assert.equal(accepted.categories.functional, true);
    assert.equal(readCookieConsent().categories.functional, true);
    assert.equal(store.has(COOKIE_CONSENT_STORAGE_KEY), true);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('no Apple authentication, Sparkles icon, or landing navbar references remain in source', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const files: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) files.push(full);
    }
  }
  walk(srcRoot);

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/\bSparkles\b/.test(content), false, `Sparkles found in ${file}`);
    assert.equal(/Continue with Apple|AppleLogo/i.test(content), false, `Apple auth found in ${file}`);
    assert.equal(/LandingNav/.test(content), false, `LandingNav found in ${file}`);
  }
});

test('landing page and encryption showcase exclude developer jargon and keep exact 3-step consumer copy', () => {
  const landingFiles = [
    path.resolve(process.cwd(), 'src/components/landing/LandingPage.tsx'),
    path.resolve(process.cwd(), 'src/components/landing/EncryptionShowcase.tsx'),
    path.resolve(process.cwd(), 'src/components/landing/EditorialFooter.tsx'),
  ];

  const bannedPattern =
    /\b(PKCE|Ciphertext|Plaintext|PBKDF2|AES-256-GCM|Row Level Security|Random 96-bit IV|toBase64Short|PostgreSQL|AAD)\b/i;

  for (const file of landingFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(bannedPattern.test(content), false, `Developer jargon found in ${file}`);
  }

  const landingContent = fs.readFileSync(landingFiles[0], 'utf8');
  assert.match(landingContent, /Your secrets stay yours\./);
  assert.match(landingContent, /Continue securely with Google or GitHub\./);
  assert.match(landingContent, /Your personal passphrase keeps your vault protected\./);
  assert.match(landingContent, /Your encrypted information stays synchronized across your devices\./);
  assert.match(landingContent, /href="\/security"/);
});
