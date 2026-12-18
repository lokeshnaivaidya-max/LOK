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
    '> LOK is a personal password manager and encrypted digital vault built for modern web browsers. All saved passwords, API keys, Wi-Fi passwords, card summaries (without security codes), and private notes are locked on your device before they are synchronized.',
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
    '- Vault Protection: Locked with your personal vault passphrase and an optional offline Personal Recovery Key. Every entry and saved password history is encrypted on your device before cloud sync.',
    '- Cloud Storage & Access Control: Encrypted vault entries and basic account details (active devices, security alerts, and timestamps) are stored privately under account-scoped access controls.',
    '- Implemented Features: 11 built-in categories + custom collections, instant local search (`Cmd/Ctrl+K`), strong password and passphrase generator, saved password history, Password Health Check with opt-in data breach checking, browser and password manager import, active device session management, permanent account deletion, and encrypted backup export/import.',
    '- Recovery & Security Boundaries: LOK never transmits your vault passphrase or stores unencrypted recovery keys on our servers. An email verification code alone cannot unlock your vault without your offline Personal Recovery Key.',
    '',
    '## Public Documentation',
    `- [Home](${PRODUCTION_ORIGIN}/): Overview, live device-side protection demonstration, organization model, and two-layer access model.`,
    `- [Security & Privacy](${PRODUCTION_ORIGIN}/security): How your passphrase, Personal Recovery Key, and device-side locking protect your vault.`,
    `- [Help Center & Answers](${PRODUCTION_ORIGIN}/help): Direct answers on encryption, supported items, Google/GitHub sign-in, multi-device sync, backups, and data deletion.`,
    `- [Privacy Policy](${PRODUCTION_ORIGIN}/privacy): Transparent separation between encrypted vault items and essential account information.`,
    `- [Terms of Use](${PRODUCTION_ORIGIN}/terms): Account eligibility, user ownership, passphrase responsibility, and liability boundaries.`,
    `- [Cookie Policy](${PRODUCTION_ORIGIN}/cookies): Essential sign-in session storage, appearance preferences, and optional opt-in public-page analytics with zero marketing cookies.`,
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
    <a href="/" style="display:inline-flex;align-items:center;gap:0.65rem;text-decoration:none;color:var(--lok-ink,#171D30);font-weight:600;letter-spacing:-0.01em;">
      <picture>
        <source srcset="/brand/logo-ui.webp" type="image/webp" />
        <img src="/brand/logo-ui.png" alt="LOK — Lock. Organize. Keep." width="32" height="32" style="border-radius:0.5rem;border:1px solid var(--lok-border,rgba(23,29,48,0.1));background:#fff;" />
      </picture>
      <span>LOK</span>
    </a>
    <nav aria-label="Primary" style="display:flex;align-items:center;gap:1.25rem;font-size:0.75rem;">
      ${
        minimal
          ? ''
          : `<a href="/security" style="color:var(--lok-cobalt,#304DA8);text-decoration:none;">Security</a>
      <a href="/help" style="color:var(--lok-cobalt,#304DA8);text-decoration:none;">Help</a>
      <a href="/privacy" style="color:var(--lok-cobalt,#304DA8);text-decoration:none;">Privacy</a>
      <a href="/contact" style="color:var(--lok-cobalt,#304DA8);text-decoration:none;">Contact</a>`
      }
      <a href="/auth" style="color:var(--lok-ink,#171D30);font-weight:500;text-decoration:none;">Open vault</a>
    </nav>
  </header>`;
}

function renderSharedPublicFooterHtml(): string {
  return `
  <footer style="border-top:1px solid var(--lok-border,rgba(23,29,48,0.1));max-width:72rem;margin:3rem auto 0;padding:2rem 1.5rem 3rem;font-size:0.875rem;color:var(--lok-muted,#5E657A);">
    <p style="margin-bottom:1rem;color:var(--lok-ink,#171D30);font-weight:500;">LOK — Lock. Organize. Keep.</p>
    <nav aria-label="Footer navigation" style="display:flex;flex-wrap:wrap;gap:1rem 1.5rem;margin-bottom:1rem;">
      <a href="/security" style="color:var(--lok-cobalt,#304DA8);">Security</a>
      <a href="/help" style="color:var(--lok-cobalt,#304DA8);">Help and support</a>
      <a href="/terms" style="color:var(--lok-cobalt,#304DA8);">Terms of Use</a>
      <a href="/privacy" style="color:var(--lok-cobalt,#304DA8);">Privacy Policy</a>
      <a href="/cookies" style="color:var(--lok-cobalt,#304DA8);">Cookie Policy</a>
      <a href="/disclaimer" style="color:var(--lok-cobalt,#304DA8);">Disclaimer</a>
      <a href="/acceptable-use" style="color:var(--lok-cobalt,#304DA8);">Acceptable Use Policy</a>
      <a href="/copyright" style="color:var(--lok-cobalt,#304DA8);">Copyright &amp; IP</a>
      <a href="/contact" style="color:var(--lok-cobalt,#304DA8);">Contact</a>
      <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-ink,#171D30);">${OFFICIAL_EMAIL}</a>
    </nav>
    <p>© 2026 LOK. All rights reserved. Third-party names and trademarks belong to their respective owners.</p>
  </footer>`;
}

function renderLegalDocHtml(doc: LegalDocumentSpec): string {
  const sectionsHtml = doc.sections
    .map(
      (sec) => `
      <section id="${escapeHtml(sec.id)}" style="padding:1.25rem 0;border-bottom:1px solid var(--lok-border,rgba(23,29,48,0.1));">
        <h2>${escapeHtml(sec.number)}. ${escapeHtml(sec.title)}</h2>
        ${sec.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
      </section>`
    )
    .join('\n');

  return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#304DA8);">${escapeHtml(doc.kicker)}</p>
        <h1 style="font-size:2.25rem;line-height:1.1;margin:0.5rem 0 1rem;">${escapeHtml(doc.title)}</h1>
        <p style="color:var(--lok-muted,#5E657A);">${escapeHtml(doc.subtitle)}</p>
        <p style="font-size:0.875rem;color:var(--lok-muted,#5E657A);">Effective: ${escapeHtml(doc.effectiveDate)} · Last updated: ${escapeHtml(doc.lastUpdated)}</p>
        ${sectionsHtml}
        <p style="margin-top:1.5rem;font-size:0.875rem;color:var(--lok-muted,#5E657A);">${escapeHtml(doc.legalReviewNote)}</p>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
}

export function renderPublicRouteBodyHtml(route: PublicIndexableRoute): string {
  if (route === '/') {
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(true)}
    <main style="max-width:72rem;margin:0 auto;padding:0 1.5rem;">
      <section style="min-height:max(540px,78vh);display:flex;align-items:center;padding:2.5rem 0 3.5rem;">
        <div style="max-width:34rem;">
          <p style="font-size:0.6875rem;font-weight:500;letter-spacing:0.16em;text-transform:uppercase;color:var(--lok-muted,#5E657A);margin:0 0 1.25rem;">Your personal password manager</p>
          <h1 style="font-family:'Space Grotesk Variable',system-ui,sans-serif;font-weight:650;font-size:clamp(3.25rem,5.5vw,5.25rem);line-height:0.95;letter-spacing:-0.02em;margin:0 0 1.5rem;color:var(--lok-ink,#171D30);">Lock.<br/>Organize.<br/><em style="font-style:italic;color:var(--lok-cobalt,#304DA8);">Keep.</em></h1>
          <p style="font-size:0.9375rem;line-height:1.62;color:var(--lok-muted,#5E657A);margin:0 0 1.75rem;max-width:28rem;">One quiet place for every password, private note, API key, and recovery code—protected on your device before it ever syncs.</p>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:1.25rem;">
            <a href="/auth" style="display:inline-flex;align-items:center;gap:0.5rem;border-radius:0.5rem;background:var(--lok-navy,#18213B);color:var(--lok-paper,#F6F7FA);padding:0.75rem 1.25rem;font-size:0.8125rem;font-weight:500;text-decoration:none;">Open your vault</a>
            <a href="/help" style="font-size:0.8125rem;font-weight:500;color:var(--lok-cobalt,#304DA8);text-decoration:none;">Read Help Center</a>
          </div>
        </div>
      </section>
      <section style="margin-top:3rem;max-width:56rem;">
        <h2>Your secrets stay yours.</h2>
        <p style="color:var(--lok-muted,#5E657A);">Your private information is encrypted on your device before it is synchronized. Only you can unlock your vault with your personal passphrase. <a href="/security" style="color:var(--lok-cobalt,#304DA8);">Learn about security</a></p>
      </section>
      <section style="margin-top:2rem;max-width:56rem;">
        <h2>A little less chaos.</h2>
        <p style="color:var(--lok-muted,#5E657A);">Work accounts, banking logins, Wi-Fi passwords, and private notes settle cleanly into your personal collections.</p>
      </section>
      <section style="margin-top:2rem;max-width:56rem;">
        <h2>Find it. Just like that.</h2>
        <p style="color:var(--lok-muted,#5E657A);">Use Cmd/Ctrl+K inside your unlocked vault to pull up the right login, bank account, or Wi-Fi password in an instant, generate strong passwords, check password health, and keep personal backups.</p>
      </section>
      <section style="margin-top:2rem;max-width:56rem;">
        <h2>Your vault. Your key.</h2>
        <ol style="color:var(--lok-muted,#5E657A);">
          <li><strong>01 — Sign in:</strong> Continue securely with Google or GitHub.</li>
          <li><strong>02 — Unlock your vault:</strong> Your personal passphrase keeps your vault protected.</li>
          <li><strong>03 — Access anywhere:</strong> Your encrypted information stays synchronized across your devices.</li>
        </ol>
      </section>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/security') {
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#304DA8);">SECURITY &amp; PRIVACY</p>
        <h1>Your privacy comes first.</h1>
        <p>Your passwords and private information are protected on your device before they are synchronized. Your vault stays under your control.</p>
        <section><h2>01. Protected on your device first</h2><p>Before any login, card detail, or private note leaves your browser, it is locked on your device using your personal vault passphrase. Neither LOK nor anyone else can read your saved entries—only you hold the key to unlock them.</p></section>
        <section><h2>02. Your passphrase and Personal Recovery Kit</h2><p>Your personal passphrase protects access to your vault. During setup, you can also create an offline Personal Recovery Kit so you can regain access to your account safely if you ever forget your passphrase—keep your printed or saved kit in a safe place.</p></section>
        <section><h2>03. Account separation and extra sign-in protection</h2><p>Your vault is strictly tied to your verified Google or GitHub account so only your signed-in account can access your synced records. For added peace of mind, you can turn on two-factor authentication with an authenticator app and sign out other devices anytime.</p></section>
        <section><h2>04. Private imports and exposed password checks</h2><p>Service icons, search, and password imports from other browsers or managers happen directly inside your browser without uploading readable files. When you run an optional exposed password check, your actual passwords are never shared.</p></section>
        <section><h2>05. Report a security concern</h2><p>If you notice a potential security issue, notify us privately at <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-cobalt,#304DA8);">${OFFICIAL_EMAIL}</a> with clear steps to reproduce it. Please do not test against other people's accounts and never share passwords, verification codes, recovery keys, or passphrases.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  if (route === '/help') {
    const qaHtml = HELP_QA_ITEMS.map(
      (item) => `
      <section id="${escapeHtml(item.id)}" style="padding:1.25rem 0;border-bottom:1px solid var(--lok-border,rgba(23,29,48,0.1));">
        <h2>${escapeHtml(item.number)}. ${escapeHtml(item.question)}</h2>
        <p>${escapeHtml(item.answer)}</p>
      </section>`
    ).join('\n');
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#304DA8);">HELP CENTER &amp; ANSWERS</p>
        <h1>Clear answers on how LOK works.</h1>
        <p>Clear answers covering how LOK protects your data on your device, Google and GitHub sign-in, syncing across devices, encrypted backups, and passphrase recovery limits for LOK — Lock. Organize. Keep.</p>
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
  if (route === '/copyright') return renderLegalDocHtml(COPYRIGHT_DOCUMENT);

  if (route === '/cookies') {
    return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#304DA8);">COOKIE POLICY &amp; BROWSER STORAGE</p>
        <h1>Transparent browser storage.</h1>
        <p>LOK runs zero advertising or marketing cookies. Essential browser storage keeps you signed in, remembers your light or dark appearance choice, and saves your privacy preferences, while optional Google Analytics runs on public informational pages only after you opt in.</p>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
  }

  // /contact
  return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;">
    ${renderSharedPublicHeaderHtml(false)}
    <main style="max-width:52rem;margin:0 auto;padding:2rem 1.5rem;">
      <article>
        <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#304DA8);">SUPPORT &amp; CONTACT</p>
        <h1>Reach the LOK team directly.</h1>
        <p>Official Support &amp; Transactional Address: <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-cobalt,#304DA8);">${OFFICIAL_EMAIL}</a></p>
        <section id="security-report"><h2>Report a security vulnerability</h2><p>Send clear reproduction details privately to <a href="mailto:${OFFICIAL_EMAIL}" style="color:var(--lok-cobalt,#304DA8);">${OFFICIAL_EMAIL}</a>. Do not run automated scanners or access other users' data.</p></section>
        <section><h2>Never share secrets in support emails</h2><p>Never include passwords, API keys, OTPs, your vault passphrase, or recovery codes when emailing support. LOK support cannot recover a forgotten vault passphrase or inspect encrypted records.</p></section>
      </article>
    </main>
    ${renderSharedPublicFooterHtml()}
  </div>`;
}

export function renderNotFoundBodyHtml(): string {
  return `
  <div style="min-height:100vh;background:var(--lok-paper,#F6F7FA);color:var(--lok-ink,#171D30);font-family:'Manrope Variable',system-ui,sans-serif;line-height:1.65;padding:3rem 1.5rem;max-width:44rem;margin:0 auto;">
    <p style="font-size:0.75rem;letter-spacing:0.12em;text-transform:uppercase;color:var(--lok-cobalt,#304DA8);">PAGE NOT FOUND</p>
    <h1>404 — This page wandered off the notebook.</h1>
    <p>The address you requested does not match a known LOK page. Your encrypted vault and account data remain untouched.</p>
    <p><a href="/" style="color:var(--lok-cobalt,#304DA8);">Return home</a> · <a href="/help" style="color:var(--lok-cobalt,#304DA8);">Help Center</a></p>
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
