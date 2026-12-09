export type ShortcutPlatform = 'mac' | 'windows' | 'linux';

export type ShortcutActionId =
  | 'close_overlay'
  | 'open_search'
  | 'save_form'
  | 'submit_form'
  | 'browser_refresh'
  | 'sync_vault'
  | 'sync_vault_alt'
  | 'new_credential'
  | 'lock_vault'
  | 'open_generator'
  | 'open_favorites'
  | 'open_security_center'
  | 'toggle_theme'
  | 'open_help';

export type ShortcutScope = 'global' | 'vault' | 'form' | 'browser';

export interface ShortcutDefinition {
  id: ShortcutActionId;
  label: string;
  description: string;
  scope: ShortcutScope;
  requiresUnlockedVault: boolean;
  allowInEditable: boolean;
  preventDefault: boolean;
  keys: {
    mac: string[];
    other: string[];
  };
}

export const SHORTCUT_DEFINITIONS: readonly ShortcutDefinition[] = [
  {
    id: 'open_search',
    label: 'Universal search',
    description: 'Search unlocked credentials and collections',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌘', 'K'],
      other: ['Ctrl', 'K'],
    },
  },
  {
    id: 'new_credential',
    label: 'New credential',
    description: 'Create a new encrypted vault entry',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'N'],
      other: ['Alt', 'N'],
    },
  },
  {
    id: 'save_form',
    label: 'Save active form',
    description: 'Encrypt and save changes in an open credential form',
    scope: 'form',
    requiresUnlockedVault: true,
    allowInEditable: true,
    preventDefault: true,
    keys: {
      mac: ['⌘', 'S'],
      other: ['Ctrl', 'S'],
    },
  },
  {
    id: 'submit_form',
    label: 'Submit active form',
    description: 'Submit or save the active form',
    scope: 'form',
    requiresUnlockedVault: true,
    allowInEditable: true,
    preventDefault: true,
    keys: {
      mac: ['⌘', '↵'],
      other: ['Ctrl', 'Enter'],
    },
  },
  {
    id: 'lock_vault',
    label: 'Lock vault',
    description: 'Clear memory keys and lock the vault immediately',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'L'],
      other: ['Alt', 'L'],
    },
  },
  {
    id: 'open_generator',
    label: 'Password generator',
    description: 'Switch to the offline password generator',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'G'],
      other: ['Alt', 'G'],
    },
  },
  {
    id: 'open_favorites',
    label: 'Favorites',
    description: 'Filter the vault to starred credentials',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'F'],
      other: ['Alt', 'F'],
    },
  },
  {
    id: 'open_security_center',
    label: 'Security Center',
    description: 'Review password health and vault safety checks',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'H'],
      other: ['Alt', 'H'],
    },
  },
  {
    id: 'sync_vault',
    label: 'Sync vault (non-blocking)',
    description: 'Refresh vault data without overriding browser hard reload',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: false,
    keys: {
      mac: ['⌘', '⇧', 'R'],
      other: ['Ctrl', 'Shift', 'R'],
    },
  },
  {
    id: 'sync_vault_alt',
    label: 'Sync vault (in-app)',
    description: 'Conflict-free shortcut to synchronize vault data',
    scope: 'vault',
    requiresUnlockedVault: true,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'R'],
      other: ['Alt', 'R'],
    },
  },
  {
    id: 'toggle_theme',
    label: 'Switch theme',
    description: 'Toggle between Editorial Light and Black themes',
    scope: 'global',
    requiresUnlockedVault: false,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⌥', 'T'],
      other: ['Alt', 'T'],
    },
  },
  {
    id: 'open_help',
    label: 'Keyboard shortcuts',
    description: 'Open this keyboard shortcut reference',
    scope: 'global',
    requiresUnlockedVault: false,
    allowInEditable: false,
    preventDefault: true,
    keys: {
      mac: ['⇧', '?'],
      other: ['Shift', '?'],
    },
  },
  {
    id: 'close_overlay',
    label: 'Close overlay',
    description: 'Close the active dialog, dropdown, search, or drawer',
    scope: 'global',
    requiresUnlockedVault: false,
    allowInEditable: true,
    preventDefault: true,
    keys: {
      mac: ['Esc'],
      other: ['Esc'],
    },
  },
  {
    id: 'browser_refresh',
    label: 'Browser refresh',
    description: 'Preserved native browser reload shortcut',
    scope: 'browser',
    requiresUnlockedVault: false,
    allowInEditable: true,
    preventDefault: false,
    keys: {
      mac: ['⌘', 'R'],
      other: ['Ctrl', 'R'],
    },
  },
];

export function detectShortcutPlatform(nav?: {
  platform?: string;
  userAgent?: string;
}): ShortcutPlatform {
  const source =
    nav ??
    (typeof navigator !== 'undefined'
      ? { platform: navigator.platform, userAgent: navigator.userAgent }
      : { platform: '', userAgent: '' });
  const combined = `${source.platform ?? ''} ${source.userAgent ?? ''}`.toLowerCase();
  if (combined.includes('mac') || combined.includes('iphone') || combined.includes('ipad')) {
    return 'mac';
  }
  if (combined.includes('linux') && !combined.includes('android')) {
    return 'linux';
  }
  return 'windows';
}

export function formatShortcutKeys(
  actionId: ShortcutActionId,
  platform: ShortcutPlatform
): string[] {
  const def = SHORTCUT_DEFINITIONS.find((d) => d.id === actionId);
  if (!def) return [];
  return platform === 'mac' ? def.keys.mac : def.keys.other;
}

export function getShortcutCompactBadge(
  actionId: ShortcutActionId,
  platform: ShortcutPlatform
): string {
  const parts = formatShortcutKeys(actionId, platform);
  if (platform === 'mac') {
    return parts.join('');
  }
  return parts.join('+');
}

export interface KeyEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  target?: unknown;
}

export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    type?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };

  if (el.isContentEditable) return true;
  if (typeof el.getAttribute === 'function') {
    const ce = el.getAttribute('contenteditable');
    if (ce === '' || ce === 'true' || ce === 'plaintext-only') return true;
  }

  const tag = (el.tagName ?? '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const inputType = (el.type ?? 'text').toLowerCase();
    return inputType !== 'button' && inputType !== 'submit' && inputType !== 'reset';
  }

  if (typeof el.closest === 'function') {
    if (el.closest('[contenteditable="true"], [contenteditable=""]')) return true;
  }
  return false;
}

function normalizedCode(event: KeyEventLike): string {
  return (event.code ?? '').trim();
}

function normalizedKey(event: KeyEventLike): string {
  return (event.key ?? '').toLowerCase();
}

export function matchShortcutAction(
  event: KeyEventLike,
  platform: ShortcutPlatform
): ShortcutActionId | null {
  if (event.isComposing) return null;

  const ctrl = Boolean(event.ctrlKey);
  const meta = Boolean(event.metaKey);
  const alt = Boolean(event.altKey);
  const shift = Boolean(event.shiftKey);
  const code = normalizedCode(event);
  const key = normalizedKey(event);

  const primaryMod = platform === 'mac' ? meta && !ctrl : ctrl && !meta;
  const hasAnyCmdCtrl = ctrl || meta;

  // Escape always takes top priority when unmodified
  if ((code === 'Escape' || key === 'escape') && !hasAnyCmdCtrl && !alt && !shift) {
    return event.repeat ? null : 'close_overlay';
  }

  // Primary modifier shortcuts (Cmd on macOS, Ctrl on Windows/Linux)
  if (primaryMod && !alt) {
    if (code === 'KeyR' || key === 'r') {
      if (shift) {
        return event.repeat ? null : 'sync_vault';
      }
      return 'browser_refresh';
    }
    if (!shift && (code === 'KeyK' || key === 'k')) {
      return event.repeat ? null : 'open_search';
    }
    if (!shift && (code === 'KeyS' || key === 's')) {
      return event.repeat ? null : 'save_form';
    }
    if (!shift && (code === 'Enter' || code === 'NumpadEnter' || key === 'enter')) {
      return event.repeat ? null : 'submit_form';
    }
    return null;
  }

  // Alt / Option shortcuts (must not have Ctrl/Cmd to avoid AltGr clashes)
  if (alt && !hasAnyCmdCtrl && !shift) {
    if (event.repeat) return null;
    if (code === 'KeyN' || key === 'n') return 'new_credential';
    if (code === 'KeyL' || key === 'l') return 'lock_vault';
    if (code === 'KeyG' || key === 'g') return 'open_generator';
    if (code === 'KeyF' || key === 'f') return 'open_favorites';
    if (code === 'KeyH' || key === 'h') return 'open_security_center';
    if (code === 'KeyT' || key === 't') return 'toggle_theme';
    if (code === 'KeyR' || key === 'r') return 'sync_vault_alt';
    return null;
  }

  // Shift + ? (keyboard shortcut reference)
  if (!hasAnyCmdCtrl && !alt && ((shift && code === 'Slash') || key === '?')) {
    return event.repeat ? null : 'open_help';
  }

  return null;
}
