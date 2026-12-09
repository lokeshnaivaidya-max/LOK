import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHORTCUT_DEFINITIONS,
  detectShortcutPlatform,
  formatShortcutKeys,
  getShortcutCompactBadge,
  isEditableTarget,
  matchShortcutAction,
} from '../src/lib/keyboard/shortcuts';

test('detectShortcutPlatform identifies macOS, Linux, and Windows accurately', () => {
  assert.equal(detectShortcutPlatform({ platform: 'MacIntel', userAgent: 'Mozilla/5.0 (Macintosh)' }), 'mac');
  assert.equal(detectShortcutPlatform({ platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' }), 'linux');
  assert.equal(detectShortcutPlatform({ platform: 'Win32', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' }), 'windows');
  assert.equal(detectShortcutPlatform({ platform: 'Linux armv8l', userAgent: 'Mozilla/5.0 (Linux; Android 14)' }), 'windows');
});

test('matchShortcutAction handles macOS Cmd vs Windows/Linux Ctrl, preserves native reload, and supports non-blocking sync', () => {
  // macOS Cmd+K opens search; Windows Ctrl+K opens search; opposite modifier does not clash
  assert.equal(matchShortcutAction({ key: 'k', code: 'KeyK', metaKey: true }, 'mac'), 'open_search');
  assert.equal(matchShortcutAction({ key: 'k', code: 'KeyK', ctrlKey: true }, 'mac'), null);
  assert.equal(matchShortcutAction({ key: 'k', code: 'KeyK', ctrlKey: true }, 'windows'), 'open_search');
  assert.equal(matchShortcutAction({ key: 'k', code: 'KeyK', ctrlKey: true }, 'linux'), 'open_search');

  // Native Ctrl/Cmd+R preserves browser refresh (never blocked)
  assert.equal(matchShortcutAction({ key: 'r', code: 'KeyR', metaKey: true }, 'mac'), 'browser_refresh');
  assert.equal(matchShortcutAction({ key: 'r', code: 'KeyR', ctrlKey: true }, 'windows'), 'browser_refresh');
  const browserRefreshDef = SHORTCUT_DEFINITIONS.find((d) => d.id === 'browser_refresh');
  assert.equal(browserRefreshDef?.preventDefault, false);

  // Ctrl/Cmd+Shift+R triggers non-blocking sync without overriding browser hard reload
  assert.equal(
    matchShortcutAction({ key: 'R', code: 'KeyR', metaKey: true, shiftKey: true }, 'mac'),
    'sync_vault'
  );
  assert.equal(
    matchShortcutAction({ key: 'R', code: 'KeyR', ctrlKey: true, shiftKey: true }, 'linux'),
    'sync_vault'
  );
  const syncVaultDef = SHORTCUT_DEFINITIONS.find((d) => d.id === 'sync_vault');
  assert.equal(syncVaultDef?.preventDefault, false);

  // Conflict-free Alt/Option+R in-app sync alternative
  assert.equal(matchShortcutAction({ key: '®', code: 'KeyR', altKey: true }, 'mac'), 'sync_vault_alt');
  assert.equal(matchShortcutAction({ key: 'r', code: 'KeyR', altKey: true }, 'windows'), 'sync_vault_alt');
});

test('matchShortcutAction uses event.code to survive macOS Option dead-key glyphs and blocks held-key repeat/IME composing', () => {
  // On macOS, Option+N produces 'Dead' or '˜', Option+G produces '©', Option+F produces 'ƒ', Option+L produces '¬', Option+T produces '†'
  assert.equal(matchShortcutAction({ key: 'Dead', code: 'KeyN', altKey: true }, 'mac'), 'new_credential');
  assert.equal(matchShortcutAction({ key: '¬', code: 'KeyL', altKey: true }, 'mac'), 'lock_vault');
  assert.equal(matchShortcutAction({ key: '©', code: 'KeyG', altKey: true }, 'mac'), 'open_generator');
  assert.equal(matchShortcutAction({ key: 'ƒ', code: 'KeyF', altKey: true }, 'mac'), 'open_favorites');
  assert.equal(matchShortcutAction({ key: '˙', code: 'KeyH', altKey: true }, 'mac'), 'open_security_center');
  assert.equal(matchShortcutAction({ key: '†', code: 'KeyT', altKey: true }, 'mac'), 'toggle_theme');

  // Ctrl/Cmd+S & Ctrl/Cmd+Enter form submission/save
  assert.equal(matchShortcutAction({ key: 's', code: 'KeyS', metaKey: true }, 'mac'), 'save_form');
  assert.equal(matchShortcutAction({ key: 'Enter', code: 'Enter', ctrlKey: true }, 'windows'), 'submit_form');

  // Esc & Shift+?
  assert.equal(matchShortcutAction({ key: 'Escape', code: 'Escape' }, 'windows'), 'close_overlay');
  assert.equal(matchShortcutAction({ key: '?', code: 'Slash', shiftKey: true }, 'mac'), 'open_help');

  // Held-key repeat and IME composition must be ignored
  assert.equal(matchShortcutAction({ key: 's', code: 'KeyS', ctrlKey: true, repeat: true }, 'windows'), null);
  assert.equal(matchShortcutAction({ key: 'n', code: 'KeyN', altKey: true, repeat: true }, 'linux'), null);
  assert.equal(matchShortcutAction({ key: 'k', code: 'KeyK', ctrlKey: true, isComposing: true }, 'windows'), null);
});

test('isEditableTarget protects typing inputs and contenteditable regions while allowing non-text input buttons', () => {
  assert.equal(isEditableTarget({ tagName: 'INPUT', type: 'text' }), true);
  assert.equal(isEditableTarget({ tagName: 'INPUT', type: 'password' }), true);
  assert.equal(isEditableTarget({ tagName: 'TEXTAREA' }), true);
  assert.equal(isEditableTarget({ tagName: 'SELECT' }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: 'SPAN', getAttribute: (n: string) => (n === 'contenteditable' ? 'true' : null) }), true);

  assert.equal(isEditableTarget({ tagName: 'INPUT', type: 'submit' }), false);
  assert.equal(isEditableTarget({ tagName: 'INPUT', type: 'button' }), false);
  assert.equal(isEditableTarget({ tagName: 'BUTTON' }), false);
  assert.equal(isEditableTarget(null), false);
});

test('OS badge formatting renders macOS glyphs vs Windows/Linux labels accurately', () => {
  assert.deepEqual(formatShortcutKeys('open_search', 'mac'), ['⌘', 'K']);
  assert.deepEqual(formatShortcutKeys('open_search', 'windows'), ['Ctrl', 'K']);
  assert.equal(getShortcutCompactBadge('open_search', 'mac'), '⌘K');
  assert.equal(getShortcutCompactBadge('open_search', 'linux'), 'Ctrl+K');
});
