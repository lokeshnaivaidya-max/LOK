import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SAFE_NAV_STORAGE_KEY,
  classifyAuthSessionTransition,
  clearSafeNavigationState,
  hasInactivityLockExpired,
  readSafeNavigationState,
  saveSafeNavigationState,
} from '../src/lib/security/sessionLifecycle';

test('classifyAuthSessionTransition preserves loaded UI on same-user token refreshes and only resets on signout or user change', () => {
  assert.equal(classifyAuthSessionTransition('user-1', { user: { id: 'user-1' } }), 'same_user_refresh');
  assert.equal(classifyAuthSessionTransition(null, { user: { id: 'user-1' } }), 'new_or_changed_user');
  assert.equal(classifyAuthSessionTransition('user-1', { user: { id: 'user-2' } }), 'new_or_changed_user');
  assert.equal(classifyAuthSessionTransition('user-1', null), 'signout');
  assert.equal(classifyAuthSessionTransition(null, null), 'signout');
});

test('hasInactivityLockExpired accurately enforces configured timeout across throttled background tabs', () => {
  const start = 1_700_000_000_000;
  assert.equal(hasInactivityLockExpired(start, 15, start + 30_000), false);
  assert.equal(hasInactivityLockExpired(start, 15, start + 14 * 60_000 + 59_999), false);

  assert.equal(hasInactivityLockExpired(start, 15, start + 15 * 60_000), true);
  assert.equal(hasInactivityLockExpired(start, 15, start + 45 * 60_000), true);

  assert.equal(hasInactivityLockExpired(null, 5, start), false);
});

test('safe navigation persistence stores only non-sensitive navigation state and clears cleanly on signout', () => {
  const store = new Map<string, string>();
  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    saveSafeNavigationState({
      pathname: '/vault',
      activeSection: 'developer',
      settingsTab: 'appearance',
      sortMode: 'recent',
      scrollY: 420,
    });

    const raw = store.get(SAFE_NAV_STORAGE_KEY);
    assert.ok(raw);
    const parsedJson = JSON.parse(raw!) as Record<string, unknown>;
    assert.deepEqual(Object.keys(parsedJson).sort(), [
      'activeSection',
      'pathname',
      'scrollY',
      'settingsTab',
      'sortMode',
      'updatedAt',
    ]);

    const restoredVault = readSafeNavigationState('/vault');
    assert.equal(restoredVault?.activeSection, 'developer');
    assert.equal(restoredVault?.settingsTab, 'appearance');
    assert.equal(restoredVault?.sortMode, 'recent');

    const restoredSettings = readSafeNavigationState('/settings');
    assert.equal(restoredSettings?.settingsTab, 'appearance');

    assert.equal(readSafeNavigationState('/privacy'), null);

    clearSafeNavigationState();
    assert.equal(store.has(SAFE_NAV_STORAGE_KEY), false);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('App shell keeps bootstrap keyed on user ID rather than volatile Session reference', () => {
  const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(appSource, /classifyAuthSessionTransition/);
  assert.match(appSource, /hasInactivityLockExpired/);
  assert.match(appSource, /\[sessionUserId,\s*refreshSecurityAndMfa,\s*clearMemoryVault\]/);
  assert.equal(/setConfigLoaded\(false\);\s*setConfigError\(false\);\s*setMfaChecked\(false\);/.test(appSource), true);
  assert.equal(/\[\s*session\s*,\s*refreshSecurityAndMfa\s*\]/.test(appSource), false);
  assert.equal(appSource.includes('liq-goo'), false);
});

test('Editorial sketchbook theme toggle uses compact stroke SVG control with accessible mobile hit area', () => {
  const toggleSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ThemeToggle.tsx'),
    'utf8'
  );
  assert.match(toggleSource, /role="switch"/);
  assert.match(toggleSource, /aria-checked=\{isDark\}/);
  assert.match(toggleSource, /h-8 w-8/);
  assert.match(toggleSource, /before:-inset-1\.5/);
  assert.match(toggleSource, /useReducedMotion/);
  assert.match(toggleSource, /pathLength/);

  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.equal(css.includes('.liq-sw'), false);
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'src/components/Liquid.tsx')), false);
});
