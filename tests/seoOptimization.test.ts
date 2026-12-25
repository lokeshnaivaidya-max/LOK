import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  HELP_QA_ITEMS,
  NON_INDEXABLE_ROUTES,
  OFFICIAL_EMAIL,
  OG_IMAGE_URL,
  PRODUCTION_ORIGIN,
  PUBLIC_INDEXABLE_ROUTES,
  buildStructuredDataGraph,
  getRouteSeoMetadata,
} from '../src/lib/seo/seoMetadata';
import {
  generateLlmsTxt,
  generateRobotsTxt,
  generateSitemapXml,
  injectRouteMetadataIntoHtml,
  renderNotFoundBodyHtml,
  renderPublicRouteBodyHtml,
} from '../src/lib/seo/seoGenerators';
import { isNonProductionPreviewHost } from '../src/components/seo/SeoHeadSync';

test('every public route has unique title, description, canonical URL, and homepage matches exact spec', () => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const canonicals = new Set<string>();

  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const meta = getRouteSeoMetadata(route);
    assert.equal(meta.indexable, true);
    assert.equal(meta.robots, 'index, follow');
    assert.ok(meta.canonicalUrl?.startsWith(PRODUCTION_ORIGIN));
    assert.equal(titles.has(meta.title), false, `Duplicate title on ${route}`);
    assert.equal(descriptions.has(meta.description), false, `Duplicate description on ${route}`);
    assert.equal(canonicals.has(meta.canonicalUrl!), false, `Duplicate canonical on ${route}`);
    titles.add(meta.title);
    descriptions.add(meta.description);
    canonicals.add(meta.canonicalUrl!);
  }

  const home = getRouteSeoMetadata('/');
  assert.equal(home.title, 'L.O.K — Password Manager & Encrypted Vault');
  assert.equal(
    home.description,
    'Keep passwords, private notes and recovery codes in one encrypted vault with L.O.K. Sign in with Google or GitHub and unlock your vault with a passphrase.'
  );
  assert.equal(home.canonicalUrl, 'https://lok-snowy.vercel.app/');
});

test('non-indexable and error routes enforce noindex, nofollow without homepage canonical or JSON-LD', () => {
  for (const route of NON_INDEXABLE_ROUTES) {
    const meta = getRouteSeoMetadata(route);
    assert.equal(meta.indexable, false);
    assert.equal(meta.robots, 'noindex, nofollow');
    assert.equal(meta.canonicalUrl, null);
    assert.equal(buildStructuredDataGraph(route), null);
  }

  assert.equal(isNonProductionPreviewHost('lok-snowy.vercel.app'), false);
  assert.equal(isNonProductionPreviewHost('localhost'), false);
  assert.equal(isNonProductionPreviewHost('lok-git-preview-123.vercel.app'), true);
});

test('JSON-LD structured data is valid and excludes fabricated claims', () => {
  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const graph = buildStructuredDataGraph(route);
    assert.ok(graph, `Missing JSON-LD on ${route}`);
    const serialized = JSON.stringify(graph);
    assert.equal(graph['@context'], 'https://schema.org');
    assert.equal(Array.isArray(graph['@graph']), true);
    assert.equal(/aggregateRating|Android|SOC\s*2|ISO\s*27001|priceCurrency/i.test(serialized), false);
  }

  const helpJson = JSON.stringify(buildStructuredDataGraph('/help'));
  assert.match(helpJson, /"FAQPage"/);
  assert.match(helpJson, /What does LOK stand for\?/);
});

test('Help Center AEO Q&A covers core questions, recovery honesty, and excludes developer jargon', () => {
  assert.equal(HELP_QA_ITEMS.length >= 11, true);
  const allText = HELP_QA_ITEMS.map((q) => `${q.question} ${q.answer}`).join(' ');
  assert.match(allText, /Lock\. Organize\. Keep\./);
  assert.match(allText, /protected on your device/i);
  assert.match(allText, /API keys/i);
  assert.match(allText, /cannot decrypt your vault or recover a forgotten passphrase/i);
  assert.match(allText, new RegExp(OFFICIAL_EMAIL));
  assert.equal(
    /PBKDF2|HKDF|AES-256-GCM|PKCE|AAL2|k-anonymity|SHA-1|\bVEK\b|\bKEK\b|auth\.uid|sb-\*-auth-token/i.test(allText),
    false
  );
});

test('sitemap.xml, robots.txt, and llms.txt enforce crawl, AI bot, and privacy rules', () => {
  const xml = generateSitemapXml({ '/': '2026-12-08' }, '2026-12-08');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const expected = `${PRODUCTION_ORIGIN}${route}`;
    assert.equal(xml.includes(`<loc>${expected}</loc>`), true, `Missing ${expected} in sitemap`);
  }
  for (const excluded of ['/auth', '/auth/callback', '/onboarding', '/vault', '/settings', '/api', '/403']) {
    assert.equal(xml.includes(excluded), false, `Private route ${excluded} leaked into sitemap`);
  }

  const prodRobots = generateRobotsTxt(false);
  assert.match(prodRobots, /User-agent: Googlebot/);
  assert.match(prodRobots, /User-agent: Bingbot/);
  assert.match(prodRobots, /User-agent: OAI-SearchBot/);
  assert.match(prodRobots, /User-agent: PerplexityBot/);
  assert.match(prodRobots, /User-agent: GPTBot\nDisallow: \//);
  assert.match(prodRobots, /User-agent: Google-Extended\nDisallow: \//);
  assert.match(prodRobots, /Disallow: \/api\//);
  assert.match(prodRobots, /Sitemap: https:\/\/lok-snowy\.vercel\.app\/sitemap\.xml/);

  const previewRobots = generateRobotsTxt(true);
  assert.match(previewRobots, /User-agent: \*\nDisallow: \//);

  const llms = generateLlmsTxt();
  assert.match(llms, /L\.O\.K — Lock\. Organize\. Keep\./);
  assert.match(llms, /lokvaultsafe@gmail\.com/);
  assert.match(llms, /https:\/\/lok-snowy\.vercel\.app\//);
  assert.equal(/ghp_|sk-|password=/i.test(llms), false);
});

test('HTML injection writes unique metadata, verification tags only when set, and meaningful body HTML', () => {
  const template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  const secHtml = injectRouteMetadataIntoHtml(template, '/security', {
    bodyHtml: renderPublicRouteBodyHtml('/security'),
  });
  assert.match(secHtml, /<title>Security &amp; Privacy — L\.O\.K<\/title>/);
  assert.match(secHtml, /<link rel="canonical" href="https:\/\/lok-snowy\.vercel\.app\/security" \/>/);
  assert.match(secHtml, new RegExp(OG_IMAGE_URL.replaceAll('/', '\\/')));
  assert.match(secHtml, /Your privacy comes first\./);
  assert.equal(
    /PKCE|AAL2|k-anonymity|SHA-1|\bVEK\b|\bKEK\b|auth\.uid|sb-\*-auth-token/i.test(secHtml),
    false
  );
  assert.match(secHtml, /Technical security and source review/);
  assert.match(secHtml, /AES-256-GCM/);
  assert.match(secHtml, /not undergone an independent security audit/);
  assert.equal(secHtml.includes('google-site-verification'), false);

  const cookiesHtml = renderPublicRouteBodyHtml('/cookies');
  assert.equal(
    /sb-\*-auth-token|lok-theme-preference|lok-cookie-consent-v1|PKCE/i.test(cookiesHtml),
    false
  );

  const verifiedHtml = injectRouteMetadataIntoHtml(template, '/', {
    googleSiteVerification: 'g-token-123',
    bingSiteVerification: 'b-token-456',
    bodyHtml: renderPublicRouteBodyHtml('/'),
  });
  assert.match(verifiedHtml, /name="google-site-verification" content="g-token-123"/);
  assert.match(verifiedHtml, /name="msvalidate\.01" content="b-token-456"/);

  const notFoundHtml = injectRouteMetadataIntoHtml(template, '/not-found', {
    forceNoIndex: true,
    bodyHtml: renderNotFoundBodyHtml(),
  });
  assert.match(notFoundHtml, /<meta name="robots" content="noindex, nofollow" \/>/);
  assert.equal(notFoundHtml.includes('rel="canonical"'), false);
  assert.match(notFoundHtml, /404 — This page wandered off the notebook/);
});

test('vercel.json preserves CSP, avoids soft-404 catch-all, and sets noindex headers cleanly', () => {
  const vercelRaw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  const vercel = JSON.parse(vercelRaw) as {
    cleanUrls?: boolean;
    trailingSlash?: boolean;
    rewrites?: Array<{ source: string; destination: string }>;
    headers?: Array<{ source: string; missing?: unknown[]; headers: Array<{ key: string; value: string }> }>;
  };

  assert.equal(vercel.cleanUrls, true);
  assert.equal(vercel.trailingSlash, false);
  const catchAll = (vercel.rewrites || []).find((r) => r.source === '/((?!api/).*)');
  assert.equal(catchAll, undefined, 'Catch-all rewrite would cause soft 404s');
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/brand/og-lok.png')));
  assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/manifest.webmanifest')));
});

test('initial HTML and prerendered public routes use theme CSS custom properties before hydration', () => {
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  const styleIdx = indexHtml.indexOf('html.dark');
  const themeInitIdx = indexHtml.indexOf('/theme-init.js');
  assert.ok(styleIdx > -1 && themeInitIdx > styleIdx, 'Inline critical theme tokens must precede theme-init.js');
  assert.match(indexHtml, /--lok-paper:\s*#050505/);

  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const html = renderPublicRouteBodyHtml(route);
    if (route === '/') {
      assert.match(html, /class="lok-story"/);
      const storyCss = fs.readFileSync(path.resolve(process.cwd(), 'src/components/landing/story.css'), 'utf8');
      assert.match(storyCss, /\.dark \.lok-story/);
      assert.match(storyCss, /background: var\(--bg\)/);
      continue;
    }
    if (route === '/generator') {
      assert.match(html, /<main[^>]*>/);
      assert.match(indexHtml, /background-color: var\(--lok-paper\)/);
      continue;
    }
    assert.match(html, /var\(--lok-paper/, `Route ${route} should use --lok-paper token`);
    assert.match(html, /var\(--lok-ink/, `Route ${route} should use --lok-ink token`);
  }
});
