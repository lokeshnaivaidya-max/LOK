import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderPublicRouteBodyHtml } from '../src/lib/seo/seoGenerators';

test('interior chrome uses the monochrome palette, not the old blue or peach colours', () => {
  const groups = ['auth', 'vault', 'help', 'legal', 'privacy', 'errors'];
  const legacy = /#(?:171D30|18213B|304DA8|5E657A|DEE3FF|8FA6FF|FCE0CC|E77A48|131620|222D4F)\b/i;
  for (const group of groups) {
    const dir = join('src/components', group);
    for (const file of readdirSync(dir).filter((file) => file.endsWith('.tsx'))) {
      assert.doesNotMatch(readFileSync(join(dir, file), 'utf8'), legacy, join(dir, file));
    }
  }
  assert.doesNotMatch(renderPublicRouteBodyHtml('/security'), legacy);
  assert.doesNotMatch(renderPublicRouteBodyHtml('/help'), legacy);
});

test('pre-hydration, app shell and vault gallery share the same black and white palette', () => {
  const css = readFileSync('src/index.css', 'utf8');
  const html = readFileSync('index.html', 'utf8');
  const tokens = (s: string) => [...s.matchAll(/--lok-[a-z-]+:\s*[^;]+;/g)].map((m) => m[0]);
  assert.deepEqual(tokens(css), tokens(html));
  assert.match(css, /--lok-paper: #FFFFFF;/);
  assert.match(css, /--lok-paper: #050505;/);
  assert.match(css, /--lok-ink: #090909;/);
  assert.match(css, /--lok-ink: #FFFFFF;/);
  assert.match(readFileSync('src/components/vault/gallery.css', 'utf8'), /--paper: var\(--lok-paper\)/);
});

test('internal pages use the shared theme toggle, while the original home toggle defaults are retained', () => {
  for (const page of ['help/HelpPage.tsx', 'legal/LegalPages.tsx', 'errors/ErrorPage.tsx', 'auth/AuthPage.tsx',
    'auth/MfaChallengePage.tsx', 'vault/VaultDashboard.tsx', 'vault/SettingsPage.tsx',
    'vault/VaultUnlockPage.tsx', 'vault/OnboardingPage.tsx']) {
    assert.match(readFileSync(join('src/components', page), 'utf8'), /<ThemeToggle monochrome/);
  }
  const home = readFileSync('src/components/landing/LandingPage.tsx', 'utf8');
  assert.match(home, /<ThemeToggle\s*\/>/);
  assert.doesNotMatch(home, /<ThemeToggle monochrome/);
  assert.match(readFileSync('src/components/ThemeToggle.tsx', 'utf8'), /monochrome = false/);
});

test('security alerts and actual provider logos retain their semantic colours', () => {
  const auth = readFileSync('src/components/auth/AuthPage.tsx', 'utf8');
  for (const hex of ['#4285F4', '#34A853', '#FBBC05', '#EA4335', '#B94A48', '#F87171']) {
    assert.ok(auth.includes(hex));
  }
  const recovery = readFileSync('src/components/vault/VaultUnlockPage.tsx', 'utf8');
  assert.match(recovery, /#B94A48/);
  assert.match(recovery, /#F87171/);
});
