import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clamp,
  computeHiddenFooterFrame,
  smooth,
} from '../src/components/landing/hiddenFooterMotion';

const footerPath = path.resolve(process.cwd(), 'src/components/landing/EditorialFooter.tsx');
const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
const landingPath = path.resolve(process.cwd(), 'src/components/landing/LandingPage.tsx');
const helpPath = path.resolve(process.cwd(), 'src/components/help/HelpPage.tsx');
const legalPath = path.resolve(process.cwd(), 'src/components/legal/LegalPages.tsx');

test('computeHiddenFooterFrame matches exact reference smoothstep curves at 0%, 25%, 50%, 75%, and 100%', () => {
  assert.equal(clamp(-0.2), 0);
  assert.equal(clamp(1.4), 1);
  assert.equal(smooth(0), 0);
  assert.equal(smooth(0.5), 0.5);
  assert.equal(smooth(1), 1);

  const p0 = computeHiddenFooterFrame(0);
  assert.equal(p0.reveal, 0);
  assert.equal(p0.ink, 0);
  assert.equal(p0.scale, 0.91);
  assert.equal(p0.rotation, 7);
  assert.equal(p0.footerOffset, 20);
  assert.equal(p0.wordmarkOffset, 30);
  assert.equal(p0.navigationOffset, 12);

  // At 25% scroll progress, ink fill hasn't begun (<= 0.26) while footer reveal is already underway
  const p25 = computeHiddenFooterFrame(0.25);
  assert.equal(p25.ink, 0);
  assert.ok(p25.scale > 0.91 && p25.scale < 0.95);
  assert.ok(p25.rotation < 7 && p25.rotation > 4);

  // At 50% scroll progress, ink rises smoothly past baseline (~0.247)
  const p50 = computeHiddenFooterFrame(0.5);
  assert.ok(p50.ink > 0.2 && p50.ink < 0.3);
  assert.ok(p50.scale > 0.96 && p50.scale < 0.985);

  // At 75% scroll progress, reveal is nearly flat while ink continues climbing (~0.737)
  const p75 = computeHiddenFooterFrame(0.75);
  assert.ok(p75.reveal > 0.98);
  assert.ok(p75.ink > 0.7 && p75.ink < 0.8);

  // At 100% scroll progress, footer settles flat at 1.0 scale, 0deg rotation, 0 offsets, full ink
  const p100 = computeHiddenFooterFrame(1);
  assert.equal(p100.reveal, 1);
  assert.equal(p100.ink, 1);
  assert.equal(p100.scale, 1);
  assert.equal(p100.rotation, 0);
  assert.equal(p100.footerOffset, 0);
  assert.equal(p100.wordmarkOffset, 0);
  assert.equal(p100.navigationOffset, 0);
});

test('EditorialFooter implements stationary sticky reveal with 1100px perspective, SVG clipPath fill, and no opacity fades', () => {
  const code = fs.readFileSync(footerPath, 'utf8');

  assert.match(code, /sticky bottom-0/);
  assert.match(code, /z-10/);
  assert.match(code, /perspective\(1100px\)/);
  assert.match(code, /transformOrigin\s*=\s*'50% 100%'/);
  assert.match(code, /scrub:\s*true/);
  assert.equal(/once:\s*true/.test(code), false);
  assert.equal(/opacity:\s*0\.[0-9]/.test(code), false);

  // Single-SVG outline + aligned clipping rectangle solid ink fill
  assert.match(code, /<clipPath/);
  assert.match(code, /<rect ref=\{clipRectRef\}/);
  assert.match(code, /lok-wordmark-outline-text/);
  assert.match(code, /lok-wordmark-solid-text/);

  // Reduced-motion & clean UI constraints
  assert.match(code, /prefers-reduced-motion:\s*reduce/);
  const forbiddenUi =
    /Scroll to preview|Scroll to discover|001\s*[—-]\s*THE END|Reset animation|Progress bar|Sparkles/i;
  assert.equal(forbiddenUi.test(code), false);

  // Existing legal links, copyright notice, email, and Cookie Preferences preserved
  assert.match(code, /© \{year\} LOK\. All rights reserved\./);
  assert.match(code, /href="\/copyright"/);
  assert.match(code, /href="\/privacy"/);
  assert.match(code, /href="\/terms"/);
  assert.match(code, /Cookie Preferences/);
  assert.match(code, /lokvaultsafe@gmail\.com/);
});

test('global CSS and host pages preserve overflow-x: clip, light/dark wordmark fills, and opaque z-20 covering layer', () => {
  const css = fs.readFileSync(indexCssPath, 'utf8');
  assert.match(css, /overflow-x:\s*clip;/);
  assert.equal(/body\s*\{[^}]*overflow-x:\s*hidden/s.test(css), false);
  assert.match(css, /\.lok-wordmark-outline-text/);
  assert.match(css, /\.lok-wordmark-solid-text/);
  assert.match(css, /paint-order:\s*stroke fill/);

  for (const hostPath of [landingPath, helpPath, legalPath]) {
    const hostCode = fs.readFileSync(hostPath, 'utf8');
    assert.match(hostCode, /relative z-20/, `Missing relative z-20 covering layer in ${hostPath}`);
    assert.match(hostCode, /<EditorialFooter/);
  }
});
