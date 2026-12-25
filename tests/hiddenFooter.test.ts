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

test('computeHiddenFooterFrame implements compact gap-free reveal, outline hold, and bottom-to-top ink fill', () => {
  assert.equal(clamp(-0.5), 0);
  assert.equal(clamp(1.5), 1);
  assert.equal(smooth(0), 0);
  assert.equal(smooth(0.5), 0.5);
  assert.equal(smooth(1), 1);

  // At progress 0: footer rests in recessed perspective behind foreground with 0 ink
  const p0 = computeHiddenFooterFrame(0);
  assert.equal(p0.revealProgress, 0);
  assert.equal(p0.scale, 0.94);
  assert.equal(p0.rotation, 5.5);
  assert.equal(p0.ink, 0);

  // Throughout reveal, revealProgress >= progress guarantees zero vertical gap above or below foreground
  for (let i = 0; i <= 100; i += 2) {
    const p = i / 100;
    const f = computeHiddenFooterFrame(p);
    assert.ok(f.revealProgress + 1e-9 >= f.progress, `Gap invariant failed at p=${p}`);
  }

  // Mid reveal: foreground lifts smoothly uncovering outlined typography (ink remains 0)
  const p35 = computeHiddenFooterFrame(0.35);
  assert.ok(p35.revealProgress > 0.5 && p35.revealProgress < 0.95);
  assert.ok(p35.scale > 0.94 && p35.scale < 1);
  assert.ok(p35.rotation > 0 && p35.rotation < 5.5);
  assert.equal(p35.ink, 0);

  // Outline stage (0.66 - 0.68): full footer & LOK wordmark visible as pure thin outline
  const p66 = computeHiddenFooterFrame(0.66);
  assert.equal(p66.revealProgress, 1);
  assert.equal(p66.scale, 1);
  assert.equal(p66.rotation, 0);
  assert.equal(p66.footerOffset, 0);
  assert.equal(p66.wordmarkOffset, 0);
  assert.equal(p66.navigationOffset, 0);
  assert.equal(p66.ink, 0);

  // Ink-fill phase (0.68 - 0.97): bottom-to-top ink progresses smoothly from 0 to 1
  const p825 = computeHiddenFooterFrame(0.825);
  assert.equal(p825.revealProgress, 1);
  assert.ok(Math.abs(p825.ink - 0.5) < 1e-9);

  // Final settled bold wordmark before max scroll
  for (const p of [0.97, 1.0]) {
    const f = computeHiddenFooterFrame(p);
    assert.equal(f.ink, 1);
    assert.equal(f.scale, 1);
    assert.equal(f.rotation, 0);
    assert.equal(f.footerOffset, 0);
    assert.equal(f.navigationOffset, 0);
    assert.equal(f.wordmarkOffset, 0);
  }
});

test('HiddenFooterScene & EditorialFooter stay compact without 100vh/235vh bloat or forbidden UI', () => {
  const sceneCode = fs.readFileSync(scenePath, 'utf8');
  const footerCode = fs.readFileSync(footerPath, 'utf8');

  // Compact architecture: never use h-screen, min-h-screen, 100vh, or 235vh for footer
  assert.equal(/h-\[235vh\]|h-screen|min-h-screen|100vh/.test(sceneCode), false);
  assert.equal(/h-\[235vh\]|h-screen|min-h-screen|100vh/.test(footerCode), false);

  assert.match(sceneCode, /z-20/);
  assert.match(footerCode, /sticky bottom-0/);
  assert.match(footerCode, /z-10/);
  assert.match(footerCode, /perspective\(1100px\)/);
  assert.match(footerCode, /transformOrigin\s*=\s*'50% 100%'/);
  assert.match(footerCode, /<clipPath/);
  assert.match(footerCode, /<rect\s+ref=\{clipRectRef\}/);
  assert.match(footerCode, /lok-wordmark-outline-text/);
  assert.match(footerCode, /lok-wordmark-solid-text/);
  assert.match(footerCode, /prefers-reduced-motion:\s*reduce/);
  assert.match(footerCode, /onFocusCapture/);
  assert.equal(/lengthAdjust=/.test(footerCode), false);

  const forbiddenUi =
    /Scroll to preview|Scroll to discover|001\s*[—-]\s*THE END|Reset animation|Progress bar|Sparkles|Origami/i;
  assert.equal(forbiddenUi.test(sceneCode), false);
  assert.equal(forbiddenUi.test(footerCode), false);

  // Preserved legal links, copyright, email & cookie preferences
  assert.match(footerCode, /LokBrandLogo/);
  assert.match(footerCode, /© \{year\} LOK\. All rights reserved\./);
  assert.match(footerCode, /href="\/copyright"/);
  assert.match(footerCode, /href="\/privacy"/);
  assert.match(footerCode, /href="\/terms"/);
  assert.match(footerCode, /href="\/security"/);
  assert.match(footerCode, /Cookie Preferences/);
  assert.match(footerCode, /lokvaultsafe@gmail\.com/);
});

test('Cinematic landing cleans up animation and interior pages retain sticky reveal with overflow clipping', () => {
  const css = fs.readFileSync(indexCssPath, 'utf8');
  assert.match(css, /overflow-x:\s*clip;/);
  assert.equal(/body\s*\{[^}]*overflow-x:\s*hidden/s.test(css), false);
  assert.match(css, /\.lok-wordmark-outline-text/);
  assert.match(css, /\.lok-wordmark-solid-text/);
  assert.match(css, /paint-order:\s*stroke fill/);

  const landingCode = fs.readFileSync(landingPath, 'utf8');
  assert.match(landingCode, /import\('\.\/story\.js'\)/);
  assert.match(landingCode, /disposed = true; cleanup\?\.\(\)/);
  assert.match(landingCode, /id="security-summary"/);
  // Ensure LandingPage foreground #privacy does not force h-full inside compact scene
  assert.equal(/id="security-summary"[\s\S]{0,120}\bh-full\b/.test(landingCode), false);

  for (const hostPath of [helpPath, legalPath]) {
    const hostCode = fs.readFileSync(hostPath, 'utf8');
    assert.match(hostCode, /relative z-20/);
    assert.match(hostCode, /<EditorialFooter/);
  }
});
