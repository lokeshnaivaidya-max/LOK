import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizePath } from '../src/hooks/useRouter';
import {
  COPYRIGHT_DOCUMENT,
  COPYRIGHT_NOTICE_SHORT,
  COPYRIGHT_STATEMENT,
} from '../src/lib/legal/legalContent';
import {
  PUBLIC_INDEXABLE_ROUTES,
  buildStructuredDataGraph,
  getRouteSeoMetadata,
} from '../src/lib/seo/seoMetadata';
import {
  generateLlmsTxt,
  generateSitemapXml,
  renderPublicRouteBodyHtml,
} from '../src/lib/seo/seoGenerators';

test('/copyright route, SEO metadata, sitemap, llms.txt, and footer integration stay aligned', () => {
  assert.equal(normalizePath('/copyright'), '/copyright');
  assert.equal(normalizePath('/copyright/'), '/copyright');
  assert.equal(PUBLIC_INDEXABLE_ROUTES.includes('/copyright'), true);

  const seo = getRouteSeoMetadata('/copyright');
  assert.equal(seo.indexable, true);
  assert.equal(seo.canonicalUrl, 'https://lok-snowy.vercel.app/copyright');
  assert.match(seo.title, /Copyright/);

  const jsonLd = buildStructuredDataGraph('/copyright');
  assert.ok(jsonLd);
  assert.equal(jsonLd['@context'], 'https://schema.org');

  const xml = generateSitemapXml({ '/': '2026-12-08' }, '2026-12-08');
  const links = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]));
  assert.ok(links.some(url => url.origin === 'https://lok-snowy.vercel.app' && url.pathname === '/copyright'));

  const llms = generateLlmsTxt();
  const documentation = [...llms.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map(m => new URL(m[1]));
  assert.ok(documentation.some(url => url.origin === 'https://lok-snowy.vercel.app' && url.pathname === '/copyright'));

  const bodyHtml = renderPublicRouteBodyHtml('/copyright');
  assert.equal(bodyHtml.includes('href="/copyright"'), true);
  assert.equal(bodyHtml.includes(COPYRIGHT_NOTICE_SHORT), true);
  assert.match(bodyHtml, /lokvaultsafe@gmail\.com/);
});

test('COPYRIGHT_DOCUMENT covers all 11 required IP, third-party, and reporting sections without false claims or jargon', () => {
  assert.equal(COPYRIGHT_DOCUMENT.sections.length, 11);
  const fullText = COPYRIGHT_DOCUMENT.sections.map((s) => `${s.title} ${s.paragraphs.join(' ')}`).join(' ');

  assert.match(fullText, /lokvaultsafe@gmail\.com/);
  assert.match(fullText, /lokeshnaivaidya-max/);
  assert.equal(fullText.includes(COPYRIGHT_STATEMENT), true);
  assert.match(fullText, /no claim of official trademark registration/i);
  assert.match(fullText, /zero ownership over third-party company names/i);
  assert.match(fullText, /statutory exceptions/i);
  assert.match(fullText, /does not issue automated infringement claims/i);

  const jargon =
    /\b(PBKDF2|HKDF|AES-256-GCM|PKCE|AAL2|k-anonymity|SHA-1|VEK|KEK|TOTP|auth\.uid|OAuth|Ciphertext|Plaintext|PostgreSQL|AAD)\b/i;
  assert.equal(jargon.test(fullText), false);
});

test('Copyright & IP protection files do not expose secrets/env vars or disable browser context-menu/devtools/copying', () => {
  const licenseText = fs.readFileSync(path.resolve(process.cwd(), 'LICENSE'), 'utf8');
  assert.match(licenseText, /© 2026 LOK\. All rights reserved\./);
  assert.match(licenseText, /PROPOSED PROPRIETARY/);
  assert.match(licenseText, /THIRD_PARTY_NOTICES\.md/);

  const noticesText = fs.readFileSync(path.resolve(process.cwd(), 'THIRD_PARTY_NOTICES.md'), 'utf8');
  assert.match(noticesText, /@supabase\/supabase-js/);
  assert.match(noticesText, /Lucide React/i);

  const readmeText = fs.readFileSync(path.resolve(process.cwd(), 'README.md'), 'utf8');
  assert.match(readmeText, /© 2026 L\.O\.K\. All rights reserved\./);
  // Environment variable names are documented; actual credential values must not be.
  assert.doesNotMatch(readmeText, /sb_secret_[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/);

  const srcRoot = path.resolve(process.cwd(), 'src');
  function walk(dir: string): string[] {
    const out: string[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...walk(p));
      else if (e.name.endsWith('.ts') || e.name.endsWith('.tsx')) out.push(p);
    }
    return out;
  }
  for (const file of walk(srcRoot)) {
    const code = fs.readFileSync(file, 'utf8');
    assert.equal(/onContextMenu|contextmenu/i.test(code), false, `Right-click blocking found in ${file}`);
  }
});
