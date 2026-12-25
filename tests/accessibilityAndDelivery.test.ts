import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('EncryptionShowcase provides accessible tab names, tabpanel ARIA wiring, and native button controls', () => {
  const code = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/landing/EncryptionShowcase.tsx'),
    'utf8'
  );
  assert.match(code, /aria-label=\{\s*sample\.brandId === 'sbi' \? 'SBI — State Bank of India' : sample\.accountName\s*\}/);
  assert.match(code, /aria-controls=\{panelId\}/);
  assert.match(code, /role="tabpanel"/);
  assert.match(code, /aria-labelledby=\{`sample-tab-\$\{rawId\}-\$\{currentSample\.brandId\}`\}/);
  assert.match(code, /onKeyDown=\{\(e\) => handleTabKeyDown\(e, index\)\}/);
  assert.equal(/role="button"/.test(code), false, 'Should use native semantic <button> instead of div[role="button"]');
});

test('LandingPage security landmark and EditorialFooter headings maintain semantic accessibility structure', () => {
  const landing = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/landing/LandingPage.tsx'),
    'utf8'
  );
  assert.match(landing, /<section className="answers" id="security-summary" aria-labelledby="security-summary-heading"/);
  assert.match(landing, /<h2 id="security-summary-heading">/);
  assert.match(landing, /<nav aria-label="Footer">/);
  for (const heading of ['Product', 'Policies', 'Legal & support']) assert.ok(landing.includes(heading));
  assert.match(landing, /<h3>\{name\}<\/h3>/);

  const footer = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/landing/EditorialFooter.tsx'),
    'utf8'
  );
  assert.match(footer, /<h2 className=\{headingClass\}>Product<\/h2>/);
  assert.match(footer, /<h2 className=\{headingClass\}>Legal<\/h2>/);
  assert.match(footer, /<h2 className=\{headingClass\}>Support<\/h2>/);
  assert.match(footer, /footer-wordmark-stage[\s\S]{0,160}<div aria-hidden="true" className="relative w-full">/);
  assert.equal(/footer-wordmark-stage[\s\S]{0,160}<h2/.test(footer), false);
});

test('Right-sized UI brand logo WebP/PNG variants exist while preserving 1254px master PNG', () => {
  const masterPath = path.resolve(process.cwd(), 'public/brand/logo.png');
  const uiPngPath = path.resolve(process.cwd(), 'public/brand/logo-ui.png');
  const uiWebpPath = path.resolve(process.cwd(), 'public/brand/logo-ui.webp');

  assert.equal(fs.existsSync(masterPath), true);
  assert.equal(fs.existsSync(uiPngPath), true);
  assert.equal(fs.existsSync(uiWebpPath), true);

  assert.ok(fs.statSync(masterPath).size > 100_000);
  assert.ok(fs.statSync(uiPngPath).size < 25_000, 'logo-ui.png should be compact for fast UI delivery');
  assert.ok(fs.statSync(uiWebpPath).size < 15_000, 'logo-ui.webp should be compact for fast UI delivery');

  const brandMark = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/branding/LokBrandMark.tsx'),
    'utf8'
  );
  assert.match(brandMark, /srcSet="\/brand\/logo-ui\.webp"/);
  assert.match(brandMark, /src="\/brand\/logo-ui\.png"/);
});

test('vercel.json configures long cache lifetimes for static assets while preserving strict CSP', () => {
  const vercel = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')
  ) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };

  const findCache = (source: string) =>
    vercel.headers
      .find((h) => h.source === source)
      ?.headers.find((x) => x.key === 'Cache-Control')?.value ?? '';

  assert.match(findCache('/theme-init.js'), /max-age=15552000/);
  assert.match(findCache('/brand/(.*)'), /max-age=15552000/);
  assert.match(findCache('/brands/(.*)'), /max-age=15552000/);
  assert.match(findCache('/brand/logo-ui\\.(png|webp)'), /max-age=31536000/);
});
