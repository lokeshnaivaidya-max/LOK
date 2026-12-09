import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clamp,
  computeHiddenFooterFrame,
  computeStandaloneFooterFrame,
  smooth,
} from '../src/components/landing/hiddenFooterMotion';

const scenePath = path.resolve(process.cwd(), 'src/components/landing/HiddenFooterScene.tsx');
const footerPath = path.resolve(process.cwd(), 'src/components/landing/EditorialFooter.tsx');
const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
const landingPath = path.resolve(process.cwd(), 'src/components/landing/LandingPage.tsx');
const helpPath = path.resolve(process.cwd(), 'src/components/help/HelpPage.tsx');
const legalPath = path.resolve(process.cwd(), 'src/components/legal/LegalPages.tsx');

test('computeHiddenFooterFrame implements the 5-phase layered sticky reveal sequence accurately', () => {
  assert.equal(clamp(-0.5), 0);
  assert.equal(clamp(1.5), 1);
  assert.equal(smooth(0), 0);
  assert.equal(smooth(0.5), 0.5);
  assert.equal(smooth(1), 1);

  // Phase 1 (0-15%): Hidden recessed depth behind foreground curtain
  const p0 = computeHiddenFooterFrame(0);
  assert.equal(p0.foregroundTranslatePercent, 0);
  assert.equal(p0.scale, 0.91);
  assert.equal(p0.rotation, 7);
  assert.equal(p0.ink, 0);

  const p10 = computeHiddenFooterFrame(0.1);
  assert.equal(p10.foregroundTranslatePercent, 0);
  assert.equal(p10.scale, 0.91);
  assert.equal(p10.ink, 0);

  // Phase 2 (15-55%): Foreground curtain physically lifts upward uncovering the flattening footer
  const p35 = computeHiddenFooterFrame(0.35);
  assert.ok(p35.foregroundTranslatePercent < -30 && p35.foregroundTranslatePercent > -80);
  assert.ok(p35.scale > 0.91 && p35.scale < 1);
  assert.ok(p35.rotation > 0 && p35.rotation < 7);
  assert.equal(p35.ink, 0);

  // Phase 3 (55-65%): Foreground cleared, full footer & complete LOK wordmark hold as pure outline
  for (const p of [0.55, 0.6, 0.65]) {
    const f = computeHiddenFooterFrame(p);
    assert.equal(f.foregroundTranslatePercent, -104);
    assert.equal(f.scale, 1);
    assert.equal(f.rotation, 0);
    assert.equal(f.footerOffset, 0);
    assert.equal(f.wordmarkOffset, 0);
    assert.equal(f.navigationOffset, 0);
    assert.equal(f.ink, 0);
  }

  // Phase 4 (65-95%): Stationary footer fills all 3 LOK letters bottom-to-top
  const p80 = computeHiddenFooterFrame(0.8);
  assert.equal(p80.foregroundTranslatePercent, -104);
  assert.equal(p80.scale, 1);
  assert.equal(p80.rotation, 0);
  assert.ok(Math.abs(p80.ink - 0.5) < 1e-9);

  // Phase 5 (95-100%): Final solid bold footer composition settled before max scroll
  for (const p of [0.95, 1.0]) {
    const f = computeHiddenFooterFrame(p);
    assert.equal(f.ink, 1);
    assert.equal(f.scale, 1);
    assert.equal(f.rotation, 0);
  }

  // Standalone document fallback completes smoothly too
  assert.equal(computeStandaloneFooterFrame(0).ink, 0);
  assert.equal(computeStandaloneFooterFrame(1).ink, 1);
});

test('HiddenFooterScene & EditorialFooter implement true two-layer sticky scene with periwinkle/paper separation', () => {
  const sceneCode = fs.readFileSync(scenePath, 'utf8');
  assert.match(sceneCode, /h-\[235vh\]/);
  assert.match(sceneCode, /sticky top-0 h-screen/);
  assert.match(sceneCode, /z-10/);
  assert.match(sceneCode, /z-20/);
  assert.match(sceneCode, /scrub:\s*true/);
  assert.match(sceneCode, /prefers-reduced-motion:\s*reduce/);
  assert.match(sceneCode, /onFocusCapture/);

  const footerCode = fs.readFileSync(footerPath, 'utf8');
  assert.match(footerCode, /perspective\(1100px\)/);
  assert.match(footerCode, /transformOrigin\s*=\s*'50% 100%'/);
  assert.match(footerCode, /#E6EBFF/);
  assert.match(footerCode, /#F6F7FA/);
  assert.match(footerCode, /<clipPath/);
  assert.match(footerCode, /<rect ref=\{clipRectRef\}/);
  assert.match(footerCode, /lok-wordmark-outline-text/);
  assert.match(footerCode, /lok-wordmark-solid-text/);
  assert.equal(/opacity:\s*0\.[0-9]/.test(footerCode), false);

  const forbiddenUi =
    /Scroll to preview|Scroll to discover|001\s*[—-]\s*THE END|Reset animation|Progress bar|Sparkles/i;
  assert.equal(forbiddenUi.test(sceneCode), false);
  assert.equal(forbiddenUi.test(footerCode), false);

  // Preserved legal links & copyright
  assert.match(footerCode, /© \{year\} LOK\. All rights reserved\./);
  assert.match(footerCode, /href="\/copyright"/);
  assert.match(footerCode, /href="\/privacy"/);
  assert.match(footerCode, /Cookie Preferences/);
  assert.match(footerCode, /lokvaultsafe@gmail\.com/);
});

test('LandingPage uses HiddenFooterScene and CSS/host pages preserve overflow-x: clip', () => {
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
