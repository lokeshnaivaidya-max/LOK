import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clamp,
  computeHiddenFooterFrame,
  smooth,
} from '../src/components/landing/hiddenFooterMotion';

const scenePath = path.resolve(process.cwd(), 'src/components/landing/HiddenFooterScene.tsx');
const footerPath = path.resolve(process.cwd(), 'src/components/landing/EditorialFooter.tsx');
const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
const landingPath = path.resolve(process.cwd(), 'src/components/landing/LandingPage.tsx');
const helpPath = path.resolve(process.cwd(), 'src/components/help/HelpPage.tsx');
const legalPath = path.resolve(process.cwd(), 'src/components/legal/LegalPages.tsx');

test('computeHiddenFooterFrame clearly separates outline reveal from bottom-to-top ink fill', () => {
  assert.equal(clamp(-0.5), 0);
  assert.equal(clamp(1.5), 1);
  assert.equal(smooth(0), 0);
  assert.equal(smooth(0.5), 0.5);
  assert.equal(smooth(1), 1);

  // Start (0.0): recessed subtle perspective, parallax offsets active, outline-only (ink = 0)
  const p0 = computeHiddenFooterFrame(0);
  assert.equal(p0.scale, 0.93);
  assert.equal(p0.rotation, 6);
  assert.equal(p0.footerOffset, 18);
  assert.equal(p0.navigationOffset, 22);
  assert.equal(p0.wordmarkOffset, 12);
  assert.equal(p0.ink, 0);

  // Mid reveal (0.30): footer transitions from recessed perspective toward flat, navigation parallax moves faster, ink still 0
  const p30 = computeHiddenFooterFrame(0.3);
  assert.ok(p30.scale > 0.93 && p30.scale < 1);
  assert.ok(p30.rotation > 0 && p30.rotation < 6);
  assert.ok(p30.navigationOffset < 22 && p30.navigationOffset > 0);
  assert.equal(p30.ink, 0);

  // Outline checkpoint (0.56): full LOK outline visible before ink fill begins while perspective continues flattening
  const p56 = computeHiddenFooterFrame(0.56);
  assert.ok(p56.scale > 0.98 && p56.scale < 1);
  assert.ok(p56.rotation > 0 && p56.rotation < 2);
  assert.equal(p56.wordmarkOffset, 0);
  assert.ok(p56.navigationOffset > 0 && p56.navigationOffset < 10);
  assert.equal(p56.ink, 0);

  // Ink-fill phase (0.58 - 0.96): upright footer fills progressively from bottom to top
  const p77 = computeHiddenFooterFrame(0.77);
  assert.ok(p77.scale > 0.99);
  assert.ok(p77.ink > 0.45 && p77.ink < 0.55);

  // Upright settled by 0.88 while ink continues completing smoothly through 0.96
  const p88 = computeHiddenFooterFrame(0.88);
  assert.equal(p88.scale, 1);
  assert.equal(p88.rotation, 0);
  assert.equal(p88.footerOffset, 0);
  assert.equal(p88.navigationOffset, 0);
  assert.ok(p88.ink > 0.8 && p88.ink < 1);

  // Settled final frame (0.96 - 1.0): full solid bold wordmark
  for (const p of [0.96, 1.0]) {
    const f = computeHiddenFooterFrame(p);
    assert.equal(f.ink, 1);
    assert.equal(f.scale, 1);
    assert.equal(f.rotation, 0);
    assert.equal(f.footerOffset, 0);
    assert.equal(f.navigationOffset, 0);
    assert.equal(f.wordmarkOffset, 0);
  }
});

test('HiddenFooterScene & EditorialFooter stay compact, avoid full-viewport traps, and preserve all legal controls', () => {
  const sceneCode = fs.readFileSync(scenePath, 'utf8');
  assert.match(sceneCode, /relative z-20/);
  assert.match(sceneCode, /<EditorialFooter/);
  assert.equal(/h-\[235vh\]|h-screen|min-h-screen|100vh|ScrollTrigger/.test(sceneCode), false);

  const footerCode = fs.readFileSync(footerPath, 'utf8');
  // Single height-independent native scroll + rAF + ResizeObserver controller
  assert.match(footerCode, /requestAnimationFrame/);
  assert.match(footerCode, /ResizeObserver/);
  assert.match(footerCode, /offsetHeight/);
  assert.match(footerCode, /sticky bottom-0/);
  assert.match(footerCode, /perspective\(1100px\)/);
  assert.match(footerCode, /transformOrigin\s*=\s*'50% 100%'/);
  assert.match(footerCode, /<clipPath/);
  assert.match(footerCode, /<rect\s+ref=\{clipRectRef\}/);
  assert.match(footerCode, /lok-wordmark-outline-text/);
  assert.match(footerCode, /lok-wordmark-solid-text/);
  assert.match(footerCode, /prefers-reduced-motion:\s*reduce/);
  assert.match(footerCode, /onFocusCapture/);
  // Compact footer must never reserve full viewport height or opacity fade-only tricks
  assert.equal(/h-screen|min-h-screen|100vh|h-\[235vh\]|ScrollTrigger/.test(footerCode), false);
  assert.equal(/bg-gradient/.test(footerCode), false);
  assert.equal(/opacity:\s*0\.[0-9]/.test(footerCode), false);

  const forbiddenUi =
    /Scroll to preview|Scroll to discover|001\s*[—-]\s*THE END|Reset animation|Progress bar|Sparkles|useReducedMotion/i;
  assert.equal(forbiddenUi.test(sceneCode), false);
  assert.equal(forbiddenUi.test(footerCode), false);

  // Preserved legal links, branding, support & copyright
  assert.match(footerCode, /LokBrandLogo/);
  assert.match(footerCode, /© \{year\} LOK\. All rights reserved\./);
  assert.match(footerCode, /href="\/copyright"/);
  assert.match(footerCode, /href="\/privacy"/);
  assert.match(footerCode, /href="\/terms"/);
  assert.match(footerCode, /href="\/security"/);
  assert.match(footerCode, /Cookie Preferences/);
  assert.match(footerCode, /lokvaultsafe@gmail\.com/);
});

test('LandingPage, HelpPage, LegalPages, and global CSS support sticky reveal without breaking overflow-x clipping', () => {
  const css = fs.readFileSync(indexCssPath, 'utf8');
  assert.match(css, /overflow-x:\s*clip;/);
  assert.equal(/body\s*\{[^}]*overflow-x:\s*hidden/s.test(css), false);
  assert.match(css, /\.lok-wordmark-outline-text/);
  assert.match(css, /\.lok-wordmark-solid-text/);
  assert.match(css, /paint-order:\s*stroke fill/);

  const landingCode = fs.readFileSync(landingPath, 'utf8');
  assert.match(landingCode, /<HiddenFooterScene/);
  assert.match(landingCode, /id="privacy"/);

  for (const hostPath of [helpPath, legalPath]) {
    const hostCode = fs.readFileSync(hostPath, 'utf8');
    assert.match(hostCode, /relative z-20/);
    assert.match(hostCode, /<EditorialFooter/);
  }
});
