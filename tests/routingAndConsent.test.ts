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
import {
  GA_MEASUREMENT_ID,
  GA_SCRIPT_SRC,
  PRODUCTION_ANALYTICS_ORIGIN,
  buildSanitizedPageViewPayload,
  clearGoogleAnalyticsCookies,
  isAnalyticsHostEligible,
  isPublicAnalyticsRoute,
  resetAnalyticsRuntimeForTests,
  syncPublicAnalytics,
  type AnalyticsDocument,
  type AnalyticsGlobalWindow,
} from '../src/lib/privacy/analytics';
import { PUBLIC_INDEXABLE_ROUTES } from '../src/lib/seo/seoMetadata';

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

test('cookie consent defaults prohibit unconsented analytics/marketing and preserve PKCE/auth storage', () => {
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
    assert.equal(initial.categories.functional, false);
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

    const analyticsOnly = saveCookieConsent({ functional: false, analytics: true });
    assert.equal(analyticsOnly.categories.functional, false);
    assert.equal(analyticsOnly.categories.analytics, false);
    assert.equal(readCookieConsent().categories.analytics, false);
    assert.equal(analyticsOnly.categories.marketing, false);

    const accepted = saveCookieConsent(true);
    assert.equal(accepted.categories.functional, true);
    assert.equal(accepted.categories.analytics, false);
    assert.equal(readCookieConsent().categories.functional, true);
    assert.equal(readCookieConsent().categories.analytics, false);
    assert.equal(store.has(COOKIE_CONSENT_STORAGE_KEY), true);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('public analytics excludes the secret-generating route and allows only eligible public routes without auth, OAuth, recovery, or preview hosts', () => {
  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    assert.equal(isPublicAnalyticsRoute(route), route !== '/generator', `Unexpected analytics eligibility for ${route}`);
  }
  assert.equal(isPublicAnalyticsRoute('/help/'), true);

  const blockedRoutes = [
    '/generator',
    '/auth',
    '/auth/callback',
    '/onboarding',
    '/vault',
    '/vault/123',
    '/settings',
    '/403',
    '/offline',
    '/not-found',
    '/unexpected',
  ];
  for (const route of blockedRoutes) {
    assert.equal(isPublicAnalyticsRoute(route), false, `Expected ${route} to be blocked`);
  }

  assert.equal(isPublicAnalyticsRoute('/', '?code=oauth-code-123'), false);
  assert.equal(isPublicAnalyticsRoute('/', '?error_description=denied'), false);
  assert.equal(isPublicAnalyticsRoute('/', '?type=recovery'), false);
  assert.equal(isPublicAnalyticsRoute('/', '', '#access_token=secret'), false);

  assert.equal(isAnalyticsHostEligible('lok-snowy.vercel.app'), true);
  assert.equal(isAnalyticsHostEligible('localhost'), true);
  assert.equal(isAnalyticsHostEligible('lok-git-feature-preview.vercel.app'), false);

  const sanitized = buildSanitizedPageViewPayload('/help/?utm_source=test#top', 'https://lok-snowy.vercel.app/', 'Help');
  assert.deepEqual(sanitized, {
    page_title: 'Help',
    page_path: '/help',
    page_location: `${PRODUCTION_ANALYTICS_ORIGIN}/help`,
    send_to: GA_MEASUREMENT_ID,
  });
});

test('syncPublicAnalytics gates gtag script loading, consent mode flags, excluded routes, and cookie revocation', () => {
  resetAnalyticsRuntimeForTests();

  const appendedScripts: Array<{ src: string; async: boolean; attrs: Record<string, string> }> = [];
  const cookieWrites: string[] = [];
  let cookieJar = '_ga=GA1.1.123.456; _ga_R8QMKMTLV4=GS1.1.789; sb-auth=keep';

  const mockWin: AnalyticsGlobalWindow = {
    location: {
      hostname: 'lok-snowy.vercel.app',
      origin: PRODUCTION_ANALYTICS_ORIGIN,
      protocol: 'https:',
    },
  };

  const mockDoc: AnalyticsDocument = {
    title: 'LOK — Personal Password Manager & Digital Vault',
    get cookie() {
      return cookieJar;
    },
    set cookie(val: string) {
      cookieWrites.push(val);
      const [pair] = val.split(';');
      const [name] = pair.split('=');
      if (val.includes('max-age=0')) {
        cookieJar = cookieJar
          .split(';')
          .map((c) => c.trim())
          .filter((c) => !c.startsWith(`${name.trim()}=`))
          .join('; ');
      }
    },
    head: {
      querySelector: (selector: string) =>
        selector.includes('data-lok-ga') && appendedScripts.length > 0 ? ({} as Element) : null,
      appendChild: (node: Node) => {
        appendedScripts.push(node as unknown as { src: string; async: boolean; attrs: Record<string, string> });
        return node;
      },
    },
    createElement: () => {
      const attrs: Record<string, string> = {};
      return {
        async: false,
        src: '',
        attrs,
        setAttribute(k: string, v: string) {
          attrs[k] = v;
        },
      } as unknown as HTMLScriptElement;
    },
  };

  // 1. Before consent: no script, disabled flag set
  assert.equal(
    syncPublicAnalytics(
      { pathname: '/', analyticsConsent: false, pageTitle: 'Home' },
      { win: mockWin, doc: mockDoc }
    ),
    'disabled'
  );
  assert.equal(appendedScripts.length, 0);
  assert.equal(mockWin[`ga-disable-${GA_MEASUREMENT_ID}`], true);
  assert.equal(cookieJar.includes('_ga='), false);
  assert.equal(cookieJar.includes('sb-auth=keep'), true);

  // 2. Consented on excluded route (/vault or /auth): still no script loaded
  assert.equal(
    syncPublicAnalytics(
      { pathname: '/auth', analyticsConsent: true, pageTitle: 'Sign In' },
      { win: mockWin, doc: mockDoc }
    ),
    'disabled'
  );
  assert.equal(
    syncPublicAnalytics(
      { pathname: '/vault', analyticsConsent: true, pageTitle: 'Vault' },
      { win: mockWin, doc: mockDoc }
    ),
    'disabled'
  );
  assert.equal(appendedScripts.length, 0);

  // Even explicit historical consent must not execute third-party code or send data.
  cookieJar = '_ga=GA1.1.123.456; _ga_R8QMKMTLV4=GS1.1.789; sb-auth=keep';
  for (const pathname of ['/', '/help', '/vault', '/auth']) {
    assert.equal(syncPublicAnalytics({ pathname, analyticsConsent: true }, { win: mockWin, doc: mockDoc }), 'disabled');
  }
  assert.equal(appendedScripts.length, 0);
  assert.equal(mockWin[`ga-disable-${GA_MEASUREMENT_ID}`], true);
  assert.equal(cookieJar.includes('_ga='), false);
  assert.equal(cookieJar.includes('_ga_R8QMKMTLV4='), false);
  assert.equal(cookieJar.includes('sb-auth=keep'), true);
  assert.ok(cookieWrites.length > 0);
  assert.equal(mockWin.dataLayer, undefined);

  // Direct cookie cleanup helper sanity check
  clearGoogleAnalyticsCookies(undefined, 'lok-snowy.vercel.app');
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
  const homeCopy = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/seo/home.ts'), 'utf8');
  assert.match(homeCopy, /Sign in with Google or GitHub, then create a vault passphrase/);
  assert.match(homeCopy, /Your passphrase unlocks your saved items/);
  assert.match(homeCopy, /encrypts passwords, notes and other vault entries before uploading/);
  assert.match(landingContent, /link\('\/security',/);
  assert.match(landingContent, /STEPS.map/);
});
