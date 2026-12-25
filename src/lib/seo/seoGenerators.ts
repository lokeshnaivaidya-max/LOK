import { HEADLINE, INTRO, STEPS, ANSWERS, SECURITY_WHITEPAPER_URL, PUBLIC_SOURCE_URL } from './home';
import {
  ACCEPTABLE_USE_DOCUMENT,
  COPYRIGHT_DOCUMENT,
  DISCLAIMER_DOCUMENT,
  PRIVACY_DOCUMENT,
  TERMS_DOCUMENT,
  type LegalDocumentSpec,
} from '../legal/legalContent';
import {
  HELP_QA_ITEMS,
  OFFICIAL_EMAIL,
  OG_IMAGE_URL,
  PRODUCTION_ORIGIN,
  PUBLIC_INDEXABLE_ROUTES,
  REPOSITORY_URL,
  SITE_NAME,
  SITE_TAGLINE,
  buildStructuredDataGraph,
  getRouteSeoMetadata,
  type AnySeoRoute,
  type PublicIndexableRoute,
} from './seoMetadata';

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function generateSitemapXml(
  lastmodByRoute: Partial<Record<PublicIndexableRoute, string>>,
  fallbackDate: string
): string {
  const urls = PUBLIC_INDEXABLE_ROUTES.map((route) => {
    const spec = getRouteSeoMetadata(route);
    const lastmod = lastmodByRoute[route] || fallbackDate;
    return [
      '  <url>',
      `    <loc>${escapeHtml(spec.canonicalUrl || `${PRODUCTION_ORIGIN}${route}`)}</loc>`,
      `    <lastmod>${escapeHtml(lastmod)}</lastmod>`,
      `    <changefreq>${spec.changefreq || 'monthly'}</changefreq>`,
      `    <priority>${spec.priority || '0.7'}</priority>`,
      '  </url>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

export function generateRobotsTxt(isPreviewDeployment = false): string {
  if (isPreviewDeployment) {
    return [
      '# LOK preview deployments are excluded from search indexing.',
      'User-agent: *',
      'Disallow: /',
      '',
    ].join('\n');
  }

  return [
    '# LOK — Lock. Organize. Keep.',
    `# Production website: ${PRODUCTION_ORIGIN}/`,
    '# Private routes (/auth, /auth/callback, /onboarding, /vault, /settings) emit X-Robots-Tag: noindex, nofollow',
    '# and <meta name="robots" content="noindex, nofollow"> and require authenticated user access.',
    '',
    '# Search engines & AI search retrieval crawlers (allowed on public pages)',
    'User-agent: Googlebot',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: ChatGPT-User',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: DuckDuckBot',
    'Allow: /',
    'Disallow: /api/',
    '',
    'User-agent: Applebot',
    'Allow: /',
    'Disallow: /api/',
    '',
    '# AI model-training crawlers (opted out by default)',
    'User-agent: GPTBot',
    'Disallow: /',
    '',
    'User-agent: Google-Extended',
    'Disallow: /',
    '',
    'User-agent: CCBot',
    'Disallow: /',
    '',
    'User-agent: anthropic-ai',
    'Disallow: /',
    '',
    'User-agent: ClaudeBot',
    'Disallow: /',
    '',
    'User-agent: Bytespider',
    'Disallow: /',
    '',
    'User-agent: Meta-ExternalAgent',
    'Disallow: /',
    '',
    '# Default crawler rule',
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${PRODUCTION_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n');
}

export function generateLlmsTxt(): string {
  return [
    `# ${SITE_NAME} — ${SITE_TAGLINE}`,
    '',
    '> L.O.K (LOK) is a browser-based password manager. It encrypts vault entries on your device before syncing them.',
    '',
    'Notice: This llms.txt file is an optional informational convenience index for AI-assisted discovery and is not a ranking guarantee.',
    '',
    '## Core Facts',
    `- Product Name: ${SITE_NAME} (${SITE_TAGLINE})`,
    `- Official Website: ${PRODUCTION_ORIGIN}/`,
    `- Source Repository: ${REPOSITORY_URL}`,
    `- Official Support Email: ${OFFICIAL_EMAIL}`,
    '- Platform Availability: Browser-based web application (desktop and mobile browsers). No Android or native mobile app has been released.',
    '- Account Sign-In & Two-Step Verification: Google and GitHub sign-in, plus optional authenticator app two-step verification.',
    '- Vault Protection: Your passphrase unlocks your vault. Keep your Personal Recovery Key offline. Every entry and saved password history is encrypted on your device before cloud sync.',
    '- Cloud Storage & Access Control: Encrypted vault entries and basic account details (active devices, security alerts, and timestamps) are stored privately under account-scoped access controls.',
    '- Implemented Features: 11 built-in categories + custom collections, instant local search (`Cmd/Ctrl+K`), strong password and passphrase generator, saved password history, Password Health Check with opt-in data breach checking, browser and password manager import, active device session management, permanent account deletion, and encrypted backup export/import.',
    '- Recovery & Security Boundaries: LOK never transmits your vault passphrase or stores unencrypted recovery keys on our servers. An email verification code alone cannot unlock your vault without your recovery key (obtained through an enrolled compatible device or offline backup).',
    '',
    '## Inside your vault',
    ...STEPS.map(([heading, text]) => `- **${heading}** ${text}`),
    '',
    '## Security and recovery',
    ...ANSWERS.map(([question, answer]) => `- **${question}** ${answer}`),
    '',
    '## Public Documentation',
    `- [Home](${PRODUCTION_ORIGIN}/): Your entire digital life. Explore the sample vault, setup guide and recovery answers.`,
    `- [Security & Privacy](${PRODUCTION_ORIGIN}/security): How your passphrase, Personal Recovery Key, and device-side locking protect your vault.`,
    `- [Help Center & Answers](${PRODUCTION_ORIGIN}/help): Direct answers on encryption, supported items, Google/GitHub sign-in, multi-device sync, backups, and data deletion.`,
    `- [Privacy Policy](${PRODUCTION_ORIGIN}/privacy): Transparent separation between encrypted vault items and essential account information.`,
    `- [Terms of Use](${PRODUCTION_ORIGIN}/terms): Account eligibility, user ownership, passphrase responsibility, and liability boundaries.`,
    `- [Cookie Policy](${PRODUCTION_ORIGIN}/cookies): Essential sign-in session storage, appearance preferences, plus optional server-side public-page analytics with no tracking cookies.`,
    `- [Disclaimer](${PRODUCTION_ORIGIN}/disclaimer): Software limitations, offline backup recommendations, and third-party brand non-affiliation.`,
    `- [Acceptable Use Policy](${PRODUCTION_ORIGIN}/acceptable-use): Rules for lawful use of LOK and its infrastructure.`,
    `- [Copyright & Intellectual Property](${PRODUCTION_ORIGIN}/copyright): Ownership notices, third-party asset acknowledgments, and infringement reporting.`,
    `- [Contact & Support](${PRODUCTION_ORIGIN}/contact): Direct support email (${OFFICIAL_EMAIL}) and vulnerability or copyright reporting guidance.`,
    '',
  ].join('\n');
}

function renderSharedPublicHeaderHtml(minimal = false): string {
  return `
  <header style="max-width:72rem;margin:0 auto;padding:1.75rem 1.5rem 0;display:flex;align-items:center;justify-content:space-between;">
    <a href="/" style="display:inline-flex;align-items:center;gap:0.65rem;text-decoration:none;color:var(--lok-ink,#090909);font-weight:600;letter-spacing:-0.01em;">
      <picture>
        <source srcset="/brand/logo-ui.webp" type="image/webp" />
        <img src="/brand/logo-ui.png" alt="LOK — Lock. Organize. Keep." width="32" height="32" class="lok-navbar-logo" />
      </picture>
      <span>L.O.K</span>
    </a>
    <nav aria-label="Primary" style="display:flex;align-items:center;gap:1.25rem;font-size:0.75rem;">
      ${
        minimal
          ? ''
          : `<a href="/security" style="color:var(--lok-cobalt,#333333);text-decoration:none;">Security</a>
      <a href="/help" style="color:var(--lok-cobalt,#333333);text-decoration:none;">Help</a>
      <a href="/privacy" style="color:var(--lok-cobalt,#333333);text-decoration:none;">Privacy</a>
      <a href="/contact" style="color:var(--lok-cobalt,#333333);text-decoration:none;">Contact</a>`
      }
      <a href="/auth" style="color:var(--lok-ink,#090909);font-weight:500;text-decoration:none;">Open vault</a>
    </nav>
  </header>`;
}

function renderSharedPublicFooterHtml(): string {
  return `
  <footer style="border-top:1px solid var(--lok-border,rgba(0,0,0,0.1));max-width:72rem;margin:3rem auto 0;padding:2rem 1.5rem 3rem;font-size:0.875rem;color:var(--lok-muted,#535353);">
    <p style="margin-bottom:1rem;color:var(--lok-ink,#090909);font-weight:500;">L.O.K — Lock. Organize. Keep.</p>
    <nav aria-label="Footer navigation" style="display:flex;flex-wrap:wrap;gap:1rem 1.5rem;margin-bottom:1rem;">
      <a href="/security" style="color:var(--lok-cobalt,#333333);">Security</a>
      <a href="/help" style="color:var(--lok-cobalt,#333333);">Help and support</a>
      <a href="/terms" style="color:var(--lok-cobalt,#333333);">Terms of Use</a>
      <a href="/privacy" style="color:var(--lok-cobalt,#333333);">Privacy Policy</a>
      <a href="/cookies" style="color:var(--lok-cobalt,#333333);">Cookie Policy</a>
      <a href="/disclaimer" style="color:var(--lok-cobalt,#333333);">Disclaimer</a>
      <a href="/acceptable-use" style="color:var(--lok-cobalt,#333333);">Acceptable Use Policy</a>
      <a href="/copyright" style="color:var(--lok-cobalt,#333333);">Copyright &amp; IP</a>
      <a href="/contact" style="color:var(--lok-cobalt,#333333);">Contact</a>
      <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-ink,#090909);">${OFFICIAL_EMAIL}</a>
    </nav>
    <p>© 2026 LOK. All rights reserved. Third-party names and trademarks belong to their respective owners.</p>
  </footer>`;
}

function renderLegalDocHtml(doc: LegalDocumentSpec): string {
  const sectionsHtml = doc.sections
    .map(
      (sec) => `
      <section id="${escapeHtml(sec.id)}" style="padding:1.25rem 0;border-bottom:1px solid var(--lok-border,rgba(0,0,0,0.1));">
        <h2>${escapeHtml(sec.number)}. ${escapeHtml(sec.title)}</h2>
        ${sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
      </section>`
    )
    .join('\n');

  return `
  <div style="min-height:100vh;background:var(--lok-paper,#FFFFFF);color:var(--lok-ink,#090909);font-family:'Lato',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#333333);">${escapeHtml(doc.kicker)}</p>
        <h1 style="font-size:2.25rem;line-height:1.1;margin:0.5rem 0 1rem;">${escapeHtml(doc.title)}</h1>
        <p style="color:var(--lok-muted,#535353);">${escapeHtml(doc.subtitle)}</p>
        <p style="font-size:0.875rem;color:var(--lok-muted,#535353);">Effective: ${escapeHtml(doc.effectiveDate)} · Last updated: ${escapeHtml(doc.lastUpdated)}</p>
        ${sectionsHtml}
        <p style="margin-top:1.5rem;font-size:0.875rem;color:var(--lok-muted,#535353);">${escapeHtml(doc.legalReviewNote)}</p>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
}

export function renderPublicRouteBodyHtml(route: PublicIndexableRoute): string {
  if (route === '/') {
    return `
  <div class="lok-story">
    <div class="landing-nav"><header>
      <a href="/"><img src="/brand/logo-ui.png" alt="L.O.K home" width="44" height="44" class="lok-navbar-logo"></a>
      <nav class="story-actions"><a href="#guide">How it works</a><a href="/help">Help</a><a class="screenplay" href="/vault"><span class="lok-entry-new">Sign in ↗</span><span class="lok-entry-returning">Open vault ↗</span></a></nav>
    </header></div>
    <main>
      <section style="min-height:100svh;display:grid;align-content:center;justify-items:center;text-align:center;padding:5rem 1rem">
        <div class="over">L.O.K　 /　 Password manager</div>
        <h1 style="font:600 min(9vw,11.8svh)/1.03 Cinzel,serif;letter-spacing:-.025em;margin:23px 0 38px">${escapeHtml(HEADLINE[0])} <br><span style="font-weight:400">${escapeHtml(HEADLINE[1])}</span></h1>
        <p style="max-width:52ch;font-size:clamp(15px,1.3vw,20px)">${escapeHtml(INTRO)}</p>
        <div class="intro-actions"><a class="screenplay" href="/vault"><span class="lok-entry-new">Get started ↗</span><span class="lok-entry-returning">Open vault ↗</span></a><a href="#guide">Explore features ↓</a></div>
      </section>
      <section class="guide" id="guide">
        <h2>Inside your <i>vault.</i></h2>
        <div class="steps">${STEPS.map(([heading, text]) => `<article><div class="step-content" style="grid-column:1/-1"><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(text)}</p></div></article>`).join('')}</div>
        <a href="/help#vault-preview" class="textlink">Try the vault preview ↗</a> <a href="/generator">Generate a password ↗</a>
        <section class="answers" id="security-summary" aria-labelledby="security-summary-heading">
          <div><div class="over">Security &amp; recovery</div><h2 id="security-summary-heading">What stays <i>private?</i></h2><a href="/security">Explore security ↗</a><p><a href="${SECURITY_WHITEPAPER_URL}">Read the security whitepaper ↗</a></p><p><a href="${PUBLIC_SOURCE_URL}">Review the source code ↗</a></p></div>
          <div>${ANSWERS.map(([question, answer]) => `<details open><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join('')}</div>
        </section>
      </section>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/generator') {
    return `<main style="max-width:48rem;margin:auto;padding:2rem"><a href="/">Back to L.O.K</a><h1>Free password generator</h1><p>Generate random passwords or passphrases in your browser. No sign-in required. Enable JavaScript to use the interactive generator.</p></main>`;
  }
  if (route === '/security') {
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#FFFFFF);color:var(--lok-ink,#090909);font-family:'Lato',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#333333);">SECURITY &amp; PRIVACY</p>
        <h1>Your privacy comes first.</h1>
        <p>Your passwords and private information are protected on your device before they are synchronized. Your vault stays under your control.</p>
        <section><h2>01. Protected on your device first</h2><p>Your browser encrypts vault records using a random vault key. Your passphrase protects that key. The server receives encrypted records and sync metadata, not your readable vault contents or passphrase.</p></section>
        <section><h2>02. Your passphrase and Personal Recovery Kit</h2><p>During setup you can enroll a compatible device passkey or save an offline Personal Recovery Key. If you forget your passphrase, sign in, complete any required two-factor authentication, verify your email code and use your enrolled device or offline backup to choose a new passphrase without losing saved items. Device recovery requires the original browser data. If all recovery methods and your passphrase are lost, LOK cannot decrypt the existing records; an independently encrypted backup and its backup passphrase may let you restore its contents.</p></section>
        <section><h2>03. Account separation and extra sign-in protection</h2><p>Google or GitHub verifies your account identity, not your vault passphrase. After sign-in, your browser still needs your separate passphrase to decrypt the saved items. Optional authenticator-app MFA protects account access, and Settings lets you revoke other sessions.</p></section>
        <section><h2>04. Private imports and exposed password checks</h2><p>Service icons, search, and password imports from other browsers or managers happen directly inside your browser without uploading readable files. When you run an optional exposed password check, your actual passwords are never shared.</p></section>
        <section><h2>05. Technical security and source review</h2><p>AES-256-GCM for encryption, PBKDF2-HMAC-SHA256 (600,000 default iterations) for passphrase key derivation, and HKDF-SHA256 for recovery. LOK has not undergone an independent security audit.</p><p><a href="${SECURITY_WHITEPAPER_URL}">Read the security whitepaper ↗</a> · <a href="${PUBLIC_SOURCE_URL}">Review the source code ↗</a></p></section>
        <section><h2>06. Report a security concern</h2><p>If you notice a potential security issue, notify us privately at <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-cobalt,#333333);">${OFFICIAL_EMAIL}</a> with clear steps to reproduce it. Please do not test against other people's accounts and never share passwords, verification codes, recovery keys, or passphrases.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/help') {
    const qaHtml = HELP_QA_ITEMS.map(
      (item) => `
      <section id="${escapeHtml(item.id)}" style="padding:1.25rem 0;border-bottom:1px solid var(--lok-border,rgba(0,0,0,0.1));">
        <h2>${escapeHtml(item.number)}. ${escapeHtml(item.question)}</h2>
        <p>${escapeHtml(item.answer)}</p>
      </section>`
    ).join('\n');
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#FFFFFF);color:var(--lok-ink,#090909);font-family:'Lato',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#333333);">HELP CENTER &amp; ANSWERS</p>
        <h1>Clear answers on how L.O.K works.</h1>
        <p>Clear answers covering how LOK protects your data on your device, Google and GitHub sign-in, syncing across devices, encrypted backups, and passphrase recovery limits for LOK — Lock. Organize. Keep.</p>
        ${qaHtml}
        <section id="vault-preview"><h2>Try the vault preview.</h2><p>Search fictional sample logins and reveal or copy a sample password when the interactive page loads. No real credentials are used or saved.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/privacy') return renderLegalDocHtml(PRIVACY_DOCUMENT);
  if (route === '/terms') return renderLegalDocHtml(TERMS_DOCUMENT);
  if (route === '/disclaimer') return renderLegalDocHtml(DISCLAIMER_DOCUMENT);
  if (route === '/acceptable-use') return renderLegalDocHtml(ACCEPTABLE_USE_DOCUMENT);
  if (route === '/copyright') return renderLegalDocHtml(COPYRIGHT_DOCUMENT);

  if (route === '/cookies') {
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#FFFFFF);color:var(--lok-ink,#090909);font-family:'Lato',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#333333);">COOKIE POLICY &amp; BROWSER STORAGE</p>
        <h1>Transparent browser storage.</h1>
        <p>LOK runs zero advertising or marketing cookies. Essential browser storage keeps you signed in, remembers your light or dark appearance choice, and saves your privacy preferences, with no third-party scripts or tracking cookies. With explicit consent, LOK can send limited public-page counts to Google Analytics via its server. Sign-in, vault, and password generator pages are excluded.</p>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  // /contact
  return `
  <div style="min-height:100vh;background:var(--lok-paper,#FFFFFF);color:var(--lok-ink,#090909);font-family:'Lato',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#333333);">SUPPORT &amp; CONTACT</p>
        <h1>Reach the L.O.K team directly.</h1>
        <p>Official Support &amp; Transactional Address: <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-cobalt,#333333);">${OFFICIAL_EMAIL}</a></p>
        <section id="security-report"><h2>Report a security vulnerability</h2><p>Send clear reproduction details privately to <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-cobalt,#333333);">${OFFICIAL_EMAIL}</a>. Do not run automated scanners or access other users' data.</p></section>
        <section><h2>Never share secrets in support emails</h2><p>Never include passwords, API keys, OTPs, your vault passphrase, or recovery codes when emailing support. LOK support cannot recover a forgotten vault passphrase or inspect encrypted records.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
}

export function renderNotFoundBodyHtml(): string {
  return `
  <div style="min-height:100vh;background:var(--lok-paper,#FFFFFF);color:var(--lok-ink,#090909);font-family:'Lato',system-ui,sans-serif;line-height:1.65;padding:3rem 1.5rem;max-width:44rem;margin:0 auto;">
    <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#333333);">PAGE NOT FOUND</p>
    <h1>404 — This page wandered off the notebook.</h1>
    <p>The address you requested does not match a known LOK page. Your encrypted vault and account data remain untouched.</p>
    <p><a href="/" style="color:var(--lok-cobalt,#333333);">Return home</a> · <a href="/help" style="color:var(--lok-cobalt,#333333);">Help Center</a></p>
  </div>`;
}

export interface PrerenderHtmlOptions {
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  forceNoIndex?: boolean;
  bodyHtml?: string;
  preloadFontUrls?: string[];
}

export function injectRouteMetadataIntoHtml(
  templateHtml: string,
  route: AnySeoRoute,
  options: PrerenderHtmlOptions = {}
): string {
  const forceNoIndex = Boolean(options.forceNoIndex);
  const spec = getRouteSeoMetadata(route, forceNoIndex);
  const jsonLd = forceNoIndex ? null : buildStructuredDataGraph(route);

  const fontPreloads = (options.preloadFontUrls || []).map(
    (href) => `<link rel="preload" href="${escapeHtml(href)}" as="font" type="font/woff2" crossorigin />`
  );

  const headTags = [
    `<title>${escapeHtml(spec.title)}</title>`,
    `<meta name="description" content="${escapeHtml(spec.description)}" />`,
    `<meta name="robots" content="${escapeHtml(spec.robots)}" />`,
    spec.canonicalUrl ? `<link rel="canonical" href="${escapeHtml(spec.canonicalUrl)}" />` : '',
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:title" content="${escapeHtml(spec.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(spec.description)}" />`,
    `<meta property="og:type" content="${escapeHtml(spec.ogType)}" />`,
    spec.canonicalUrl
      ? `<meta property="og:url" content="${escapeHtml(spec.canonicalUrl)}" />`
      : '',
    `<meta property="og:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(spec.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(spec.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(spec.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(spec.ogImageAlt)}" />`,
    ...fontPreloads,
    options.googleSiteVerification
      ? `<meta name="google-site-verification" content="${escapeHtml(options.googleSiteVerification)}" />`
      : '',
    options.bingSiteVerification
      ? `<meta name="msvalidate.01" content="${escapeHtml(options.bingSiteVerification)}" />`
      : '',
    jsonLd
      ? `<script type="application/ld+json" data-lok-seo="jsonld">${JSON.stringify(jsonLd)}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  // This is the trusted Vite build template, not a general HTML sanitizer.
  // Reject already-injected JSON-LD instead of stripping executable markup with
  // a regular expression. Every route must start from the original build.
  if (templateHtml.toLowerCase().includes('application/ld+json')) {
    throw new Error('Expected original Vite template without route JSON-LD');
  }
  let html = templateHtml;
  // Strip existing SEO tags from template <head> before injecting route-specific ones
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/i, '');
  html = html.replace(/<meta\s+name="description"[\s\S]*?\/>\s*/gi, '');
  html = html.replace(/<meta\s+name="robots"[\s\S]*?\/>\s*/gi, '');
  html = html.replace(/<link\s+rel="canonical"[\s\S]*?\/>\s*/gi, '');
  html = html.replace(/<meta\s+property="og:[^"]+"[\s\S]*?\/>\s*/gi, '');
  html = html.replace(/<meta\s+name="twitter:[^"]+"[\s\S]*?\/>\s*/gi, '');
  html = html.replace(/<meta\s+name="google-site-verification"[\s\S]*?\/>\s*/gi, '');
  html = html.replace(/<meta\s+name="msvalidate\.01"[\s\S]*?\/>\s*/gi, '');

  html = html.replace(
    /(<meta\s+name="viewport"[^>]*\/>\s*)/i,
    `$1${headTags}\n    `
  );

  if (options.bodyHtml) {
    html = html.replace(
      /<div id="root"><\/div>/i,
      `<div id="root">${options.bodyHtml}</div>`
    );
  }

  return html;
}
