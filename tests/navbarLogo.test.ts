import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderPublicRouteBodyHtml } from '../src/lib/seo/seoGenerators';

test('navigation uses original transparent LOK logo with no white badge in either theme', () => {
  const master = readFileSync('public/brand/logo.png');
  const variant = readFileSync('public/brand/logo-ui.png');
  assert.equal(master[25], 6, 'original PNG is RGBA');
  assert.equal(variant[25], 6, 'UI PNG is RGBA');
  const logo = readFileSync('src/components/branding/LokBrandMark.tsx', 'utf8');
  const css = readFileSync('src/index.css', 'utf8');
  assert.match(logo, /lok-brand-logo inline-flex/);
  assert.match(logo, /const containerClass = 'p-\[3px\]'/);
  assert.match(css, /\.lok-brand-logo\s*\{[^}]*background:\s*transparent;[^}]*box-shadow:\s*none/);
  assert.match(css, /\.dark \.lok-brand-logo img,[\s\S]*?filter:\s*brightness\(0\) invert\(1\)/);
  for (const route of ['/', '/help', '/security'] as const) {
    const markup = renderPublicRouteBodyHtml(route);
    assert.match(markup, /<img src="\/brand\/logo-ui\.png"[^>]*class="lok-navbar-logo"/);
    assert.doesNotMatch(markup, /<img src="\/brand\/logo-ui\.png"[^>]*background:/);
  }
});
