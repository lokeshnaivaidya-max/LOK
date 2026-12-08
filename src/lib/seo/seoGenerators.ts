import {
  ACCEPTABLE_USE_DOCUMENT,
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
    '# and <meta name="robots" content="noindex, nofollow"> and are protected by OAuth + Supabase RLS + AES-256-GCM.',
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
    '> LOK is a personal zero-knowledge password manager and encrypted digital vault built for modern web browsers. All credential payloads, API keys, Wi-Fi passwords, card summaries (excluding CVVs), and private notes are encrypted locally inside the browser before ciphertext is synced to Supabase PostgreSQL.',
    '',
    'Notice: This llms.txt file is an optional informational convenience index for AI-assisted discovery and is not a ranking guarantee.',
    '',
    '## Core Facts',
    `- Product Name: ${SITE_NAME} (${SITE_TAGLINE})`,
    `- Official Website: ${PRODUCTION_ORIGIN}/`,
    `- Source Repository: ${REPOSITORY_URL}`,
    `- Official Support Email: ${OFFICIAL_EMAIL}`,
    '- Platform Availability: Browser-based web application (desktop and mobile browsers). No Android or native mobile app has been released.',
    '- Authentication: Google OAuth and GitHub OAuth via Supabase PKCE only.',
    '- Client Cryptography: Random 256-bit Vault Encryption Key (VEK) wrapped locally via PBKDF2-HMAC-SHA256 (600,000 iterations, random 128-bit salt); each record encrypted with AES-256-GCM, a fresh 96-bit IV, and record-bound AAD.',
    '- Cloud Storage & Access Control: Encrypted ciphertext and operational metadata (user ID, timestamps, revision numbers) stored in Supabase PostgreSQL with Row Level Security (`auth.uid() = user_id`).',
    '- Implemented Features: 11 built-in categories + custom encrypted collections, local natural-language search (`Cmd/Ctrl+K`), cryptographic password/passphrase generator, in-memory password health center, local zero-leakage brand recognition, and encrypted `.lok-backup.json` export/import.',
    '- Recovery & Security Boundaries: LOK never transmits the vault passphrase or stores escrowed master recovery keys. Email verification/OTP alone cannot decrypt a vault or recover a forgotten passphrase. LOK has not undergone an independent third-party security audit.',
    '',
    '## Public Documentation',
    `- [Home](${PRODUCTION_ORIGIN}/): Overview, client-side AES-256-GCM live demonstration, organization model, and two-layer access model.`,
    `- [Security Architecture](${PRODUCTION_ORIGIN}/security): Key hierarchy, PBKDF2-SHA256 wrapping, AES-256-GCM AAD binding, RLS, and vulnerability disclosure.`,
    `- [Help Center & Answers](${PRODUCTION_ORIGIN}/help): Direct answers on encryption, supported items, Google/GitHub sign-in, multi-device sync, backups, and data deletion.`,
    `- [Privacy Policy](${PRODUCTION_ORIGIN}/privacy): Transparent separation between encrypted vault payloads and operational account metadata.`,
    `- [Terms of Use](${PRODUCTION_ORIGIN}/terms): Account eligibility, user ownership, passphrase responsibility, and liability boundaries.`,
    `- [Cookie Policy](${PRODUCTION_ORIGIN}/cookies): Exact browser storage keys (\`sb-*-auth-token\`, theme, consent) with zero analytics or marketing cookies.`,
    `- [Disclaimer](${PRODUCTION_ORIGIN}/disclaimer): Software limitations, offline backup recommendations, and third-party brand non-affiliation.`,
    `- [Acceptable Use Policy](${PRODUCTION_ORIGIN}/acceptable-use): Rules for lawful use of LOK and its infrastructure.`,
    `- [Contact & Support](${PRODUCTION_ORIGIN}/contact): Direct support email (${OFFICIAL_EMAIL}) and vulnerability disclosure guidance.`,
    '',
  ].join('\n');
}

function renderSharedPublicHeaderHtml(): string {
  return `
  <header style="max-width:72rem;margin:0 auto;padding:1.75rem 1.5rem 1rem;display:flex;align-items:center;justify-content:space-between;">
    <a href="/" style="display:inline-flex;align-items:center;gap:0.75rem;text-decoration:none;color:#171D30;font-weight:600;">
      <img src="/brand/logo.png" alt="LOK — Lock. Organize. Keep." width="36" height="36" style="border-radius:0.5rem;border:1px solid rgba(23,29,48,0.1);background:#fff;" />
      <span>LOK</span>
    </a>
    <nav aria-label="Primary" style="display:flex;gap:1.25rem;font-size:0.875rem;">
      <a href="/security" style="color:#304DA8;text-decoration:none;">Security</a>
      <a href="/help" style="color:#304DA8;text-decoration:none;">Help</a>
      <a href="/privacy" style="color:#304DA8;text-decoration:none;">Privacy</a>
      <a href="/contact" style="color:#304DA8;text-decoration:none;">Contact</a>
      <a href="/auth" style="color:#18213B;font-weight:600;text-decoration:none;">Open vault</a>
    </nav>
  </header>`;
}

function renderSharedPublicFooterHtml(): string {
  return `
  <footer style="border-top:1px solid rgba(23,29,48,0.1);max-width:72rem;margin:3rem auto 0;padding:2rem 1.5rem 3rem;font-size:0.875rem;color:#5E657A;">
    <p style="margin-bottom:1rem;color:#171D30;font-weight:500;">LOK — Lock. Organize. Keep.</p>
    <nav aria-label="Footer navigation" style="display:flex;flex-wrap:wrap;gap:1rem 1.5rem;margin-bottom:1rem;">
      <a href="/security" style="color:#304DA8;">Security</a>
      <a href="/help" style="color:#304DA8;">Help and support</a>
      <a href="/terms" style="color:#304DA8;">Terms of Use</a>
      <a href="/privacy" style="color:#304DA8;">Privacy Policy</a>
      <a href="/cookies" style="color:#304DA8;">Cookie Policy</a>
      <a href="/disclaimer" style="color:#304DA8;">Disclaimer</a>
      <a href="/acceptable-use" style="color:#304DA8;">Acceptable Use Policy</a>
      <a href="/contact" style="color:#304DA8;">Contact</a>
      <a href="mailto:${OFFICIAL_EMAIL}" style="color:#171D30;">${OFFICIAL_EMAIL}</a>
    </nav>
    <p>© 2026 LOK. All rights reserved. Third-party names and trademarks belong to their respective owners.</p>
  </footer>`;
}

function renderLegalDocHtml(doc: LegalDocumentSpec): string {
  const sectionsHtml = doc.sections
    .map(
      (sec) => `
      <section id="${escapeHtml(sec.id)}" style="padding:1.25rem 0;border-bottom:1px solid rgba(23,29,48,0.1);">
        <h2>${escapeHtml(sec.number)}. ${escapeHtml(sec.title)}</h2>
        ${sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
      </section>`
    )
    .join('\n');

  return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml()}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:#304DA8;">${escapeHtml(doc.kicker)}</p>
        <h1 style="font-size:2.25rem;line-height:1.1;margin:0.5rem 0 1rem;">${escapeHtml(doc.title)}</h1>
        <p style="color:#5E657A;">${escapeHtml(doc.subtitle)}</p>
        <p style="font-size:0.875rem;color:#5E657A;">Effective: ${escapeHtml(doc.effectiveDate)} · Last updated: ${escapeHtml(doc.lastUpdated)}</p>
        ${sectionsHtml}
        <p style="margin-top:1.5rem;font-size:0.875rem;color:#5E657A;">${escapeHtml(doc.legalReviewNote)}</p>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
}

export function renderPublicRouteBodyHtml(route: PublicIndexableRoute): string {
  if (route === '/') {
    return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml()}
    <main style="max-width:64rem;margin:0 auto;padding:2rem 1.5rem;">
      <section>
        <p style="font-size:0.75rem;letter-spacing:0.14em;text-transform:uppercase;color:#5E657A;">Your personal password manager</p>
        <h1 style="font-size:3rem;line-height:1.02;margin:0.5rem 0 1rem;">Lock. Organize. Keep.</h1>
        <p>One quiet place for every password, private note, API key, and recovery code—encrypted in your browser before anything reaches the cloud.</p>
        <p><a href="/auth" style="color:#304DA8;font-weight:600;">Open your vault</a> · <a href="/help" style="color:#304DA8;">Read Help Center</a></p>
      </section>
      <section style="margin-top:2.5rem;">
        <h2>Client-Side Sealing with AES-256-GCM</h2>
        <p>Your vault passphrase never crosses the network. Every login, API key, Wi-Fi credential, and private note is sealed locally inside your browser using PBKDF2-HMAC-SHA256 (600,000 iterations) and AES-256-GCM before ciphertext reaches Supabase PostgreSQL.</p>
      </section>
      <section style="margin-top:2rem;">
        <h2>Organized Without Clutter</h2>
        <p>Organize GitHub logins, developer API keys, college emails, Wi-Fi passwords, banking summaries, card metadata (without storing CVVs), and private notes across 11 built-in categories and custom encrypted collections.</p>
      </section>
      <section style="margin-top:2rem;">
        <h2>Instant Local Search &amp; Password Health</h2>
        <p>Use Cmd/Ctrl+K inside your unlocked vault for natural-language search over decrypted items strictly inside browser memory, generate unbiased random passwords or passphrases, detect weak or reused secrets, and export encrypted .lok-backup.json archives.</p>
      </section>
      <section style="margin-top:2rem;">
        <h2>Two-Layer Access Model</h2>
        <ol>
          <li>Sign in with Google OAuth or GitHub OAuth via PKCE.</li>
          <li>Unlock locally with a separate vault passphrase that never leaves your browser.</li>
          <li>Sync encrypted ciphertext across devices with Supabase Row Level Security.</li>
        </ol>
      </section>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/security') {
    return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml()}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:#304DA8;">SECURITY ARCHITECTURE</p>
        <h1>Designed around browser-side trust boundaries.</h1>
        <section><h2>01. PBKDF2-SHA256 &amp; Key Wrapping</h2><p>During onboarding, your browser generates a random 256-bit Vault Encryption Key (VEK) paired with a 128-bit salt. Your separate vault passphrase derives a wrapping key using 600,000 PBKDF2-HMAC-SHA256 iterations to wrap the VEK strictly inside browser memory before cloud synchronization.</p></section>
        <section><h2>02. AES-256-GCM with Record AAD Binding</h2><p>Every credential record and custom collection is sealed individually using a fresh 96-bit random IV and Authenticated Additional Data (AAD) cryptographically binding ciphertext to its owning userId, recordType, and recordId.</p></section>
        <section><h2>03. Row Level Security &amp; Strict Browser Boundaries</h2><p>Supabase PostgreSQL enforces Row Level Security requiring auth.uid() = user_id on every user table, alongside optimistic revision checking and strict Vercel HTTP security headers (CSP, HSTS, X-Frame-Options DENY). Payment card CVV codes are never stored.</p></section>
        <section><h2>04. Zero-Leakage Local Brand Recognition</h2><p>Service recognition runs completely offline inside browser memory against a bundled local catalog. LOK never transmits credential titles, usernames, or account URLs to third-party favicon or logo services.</p></section>
        <section><h2>05. Responsible Vulnerability Disclosure</h2><p>Notify us privately at <a href="mailto:${OFFICIAL_EMAIL}">${OFFICIAL_EMAIL}</a> with reproduction notes. Never run destructive testing against other users' accounts or include live secrets.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/help') {
    const qaHtml = HELP_QA_ITEMS.map(
      (item) => `
      <section id="${escapeHtml(item.id)}" style="padding:1.25rem 0;border-bottom:1px solid rgba(23,29,48,0.1);">
        <h2>${escapeHtml(item.number)}. ${escapeHtml(item.question)}</h2>
        <p>${escapeHtml(item.answer)}</p>
      </section>`
    ).join('\n');
    return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml()}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:#304DA8;">HELP CENTER &amp; ANSWERS</p>
        <h1>Clear answers on how LOK works.</h1>
        <p>Factual documentation covering zero-knowledge browser encryption, Google and GitHub sign-in, multi-device sync, encrypted backups, and passphrase recovery limits for LOK — Lock. Organize. Keep.</p>
        ${qaHtml}
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/privacy') return renderLegalDocHtml(PRIVACY_DOCUMENT);
  if (route === '/terms') return renderLegalDocHtml(TERMS_DOCUMENT);
  if (route === '/disclaimer') return renderLegalDocHtml(DISCLAIMER_DOCUMENT);
  if (route === '/acceptable-use') return renderLegalDocHtml(ACCEPTABLE_USE_DOCUMENT);

  if (route === '/cookies') {
    return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml()}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:#304DA8;">COOKIE POLICY &amp; BROWSER STORAGE</p>
        <h1>Transparent browser storage.</h1>
        <p>LOK runs no third-party analytics SDKs, behavioral beacons, or advertising cookies. Browser storage is confined strictly to Supabase OAuth/PKCE session tokens (sb-*-auth-token), theme state (lok-theme-preference), consent choices (lok-cookie-consent-v1), and optional functional UI preferences (lok-optional-ui-pref).</p>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  // /contact
  return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml()}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:#304DA8;">SUPPORT &amp; CONTACT</p>
        <h1>Reach the LOK team directly.</h1>
        <p>Official Support &amp; Transactional Address: <a href="mailto:${OFFICIAL_EMAIL}">${OFFICIAL_EMAIL}</a></p>
        <section id="security-report"><h2>Report a security vulnerability</h2><p>Send clear reproduction details privately to <a href="mailto:${OFFICIAL_EMAIL}">${OFFICIAL_EMAIL}</a>. Do not run automated scanners or access other users' data.</p></section>
        <section><h2>Never share secrets in support emails</h2><p>Never include passwords, API keys, OTPs, your vault passphrase, or recovery codes when emailing support. LOK support cannot recover a forgotten vault passphrase or inspect encrypted records.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
}

export function renderNotFoundBodyHtml(): string {
  return `
  <div style="background:#F6F7FA;color:#171D30;font-family:Inter,system-ui,sans-serif;line-height:1.65;padding:3rem 1.5rem;max-width:44rem;margin:0 auto;">
    <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:#304DA8;">PAGE NOT FOUND</p>
    <h1>404 — This page wandered off the notebook.</h1>
    <p>The address you requested does not match a known LOK page. Your encrypted vault and account data remain untouched.</p>
    <p><a href="/" style="color:#304DA8;">Return home</a> · <a href="/help" style="color:#304DA8;">Help Center</a></p>
  </div>`;
}

export interface PrerenderHtmlOptions {
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  forceNoIndex?: boolean;
  bodyHtml?: string;
}

export function injectRouteMetadataIntoHtml(
  templateHtml: string,
  route: AnySeoRoute,
  options: PrerenderHtmlOptions = {}
): string {
  const forceNoIndex = Boolean(options.forceNoIndex);
  const spec = getRouteSeoMetadata(route, forceNoIndex);
  const jsonLd = forceNoIndex ? null : buildStructuredDataGraph(route);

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
  html = html.replace(/<script\s+type="application\/ld\+json"[\s\S]*?<\/script>\s*/gi, '');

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
