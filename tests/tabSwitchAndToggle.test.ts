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
import {
  LIQUID_TOGGLE_MID_X,
  LIQUID_TOGGLE_OPEN_X,
  LIQUID_TOGGLE_PAD,
  LIQUID_TOGGLE_SHUT_X,
  LIQUID_TOGGLE_THUMB_SIZE,
  LIQUID_TOGGLE_TRACK_HEIGHT,
  LIQUID_TOGGLE_TRACK_WIDTH,
  clamp,
} from '../src/lib/ui/liquidToggleGeometry';

test('classifyAuthSessionTransition preserves loaded UI on same-user token refreshes and only resets on signout or user change', () => {
  assert.equal(classifyAuthSessionTransition('user-1', { user: { id: 'user-1' } }), 'same_user_refresh');
  assert.equal(classifyAuthSessionTransition(null, { user: { id: 'user-1' } }), 'new_or_changed_user');
  assert.equal(classifyAuthSessionTransition('user-1', { user: { id: 'user-2' } }), 'new_or_changed_user');
  assert.equal(classifyAuthSessionTransition('user-1', null), 'signout');
  assert.equal(classifyAuthSessionTransition(null, null), 'signout');
});

test('hasInactivityLockExpired accurately enforces configured timeout across throttled background tabs', () => {
  const start = 1_700_000_000_000;
  // Returns within 15-minute timeout -> stays unlocked
  assert.equal(hasInactivityLockExpired(start, 15, start + 30_000), false);
  assert.equal(hasInactivityLockExpired(start, 15, start + 14 * 60_000 + 59_999), false);

  // Returns after 15-minute timeout -> locks immediately via wall clock
  assert.equal(hasInactivityLockExpired(start, 15, start + 15 * 60_000), true);
  assert.equal(hasInactivityLockExpired(start, 15, start + 45 * 60_000), true);

  // Null activity timestamp never falsely locks before tracking starts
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

    // Vault route state also bridges cleanly to /settings
    const restoredSettings = readSafeNavigationState('/settings');
    assert.equal(restoredSettings?.settingsTab, 'appearance');

    // Unrelated public routes do not inherit vault navigation state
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
  // Ensure bootstrap never depends directly on mutable `[session, refreshSecurityAndMfa]`
  assert.equal(/\[\s*session\s*,\s*refreshSecurityAndMfa\s*\]/.test(appSource), false);
});

test('Liquid theme toggle geometry is ~15-20% more compact with symmetric padding and mobile hit area', () => {
  // Previous dimensions were 92x46 with 36px thumb (~17% reduction -> 76x38 with 30px thumb)
  assert.equal(LIQUID_TOGGLE_TRACK_WIDTH, 76);
  assert.equal(LIQUID_TOGGLE_TRACK_HEIGHT, 38);
  assert.equal(LIQUID_TOGGLE_THUMB_SIZE, 30);
  assert.equal(LIQUID_TOGGLE_PAD, 4);
  assert.equal(LIQUID_TOGGLE_SHUT_X, 4);
  assert.equal(LIQUID_TOGGLE_OPEN_X, 42);
  assert.equal(LIQUID_TOGGLE_MID_X, 23);
  assert.equal(clamp(100, LIQUID_TOGGLE_SHUT_X, LIQUID_TOGGLE_OPEN_X), 42);
  assert.equal(clamp(-5, LIQUID_TOGGLE_SHUT_X, LIQUID_TOGGLE_OPEN_X), 4);

  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.match(css, /\.liq-sw\s*\{[^}]*width:\s*76px;\s*height:\s*38px;/);
  assert.match(css, /\.liq-sw::after\s*\{[^}]*inset:\s*-5px -4px;/);
});
