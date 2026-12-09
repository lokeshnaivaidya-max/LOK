import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const footerPath = path.resolve(process.cwd(), 'src/components/landing/EditorialFooter.tsx');
const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
const landingPath = path.resolve(process.cwd(), 'src/components/landing/LandingPage.tsx');
const helpPath = path.resolve(process.cwd(), 'src/components/help/HelpPage.tsx');
const legalPath = path.resolve(process.cwd(), 'src/components/legal/LegalPages.tsx');

test('EditorialFooter implements scrubbed GSAP ScrollTrigger hidden footer without preview clutter', () => {
  const code = fs.readFileSync(footerPath, 'utf8');

  // Sticky hidden footer + z-index behind preceding z-20 section
  assert.match(code, /sticky bottom-0/);
  assert.match(code, /z-10/);
  assert.match(code, /perspective:\s*'1400px'/);
  assert.match(code, /rotateX:\s*5\.5/);
  assert.match(code, /rotateX:\s*0/);

  // Reversible GSAP ScrollTrigger scrub timeline (no once: true)
  assert.match(code, /ScrollTrigger/);
  assert.match(code, /scrub:\s*0\.35/);
  assert.equal(/once:\s*true/.test(code), false);

  // Dual-layer outlined -> bottom-to-top solid ink wordmark in black (light) & white (dark)
  assert.match(code, /lok-wordmark-outline/);
  assert.match(code, /lok-wordmark-fill/);
  assert.match(code, /text-\[#000000\]\s+dark:text-\[#FFFFFF\]/);
  assert.match(code, /inset\(100% 0% 0% 0%\)/);
  assert.match(code, /inset\(0% 0% 0% 0%\)/);

  // Reduced-motion and graceful visibility support
  assert.match(code, /prefers-reduced-motion:\s*reduce/);
  assert.match(code, /footer-parallax-col/);

  // Strictly no prohibited preview labels, controls, or decorative gimmicks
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

test('global CSS and host pages preserve overflow-x: clip and opaque z-20 covering layer for hidden footer', () => {
  const css = fs.readFileSync(indexCssPath, 'utf8');
  assert.match(css, /overflow-x:\s*clip;/);
  assert.equal(/body\s*\{[^}]*overflow-x:\s*hidden/s.test(css), false);
  assert.match(css, /\.lok-wordmark-outline-text/);
  assert.match(css, /paint-order:\s*stroke fill/);
  assert.match(css, /\.lok-wordmark-fill/);

  for (const hostPath of [landingPath, helpPath, legalPath]) {
    const hostCode = fs.readFileSync(hostPath, 'utf8');
    assert.match(hostCode, /relative z-20/, `Missing relative z-20 covering layer in ${hostPath}`);
    assert.match(hostCode, /<EditorialFooter/);
  }
});
