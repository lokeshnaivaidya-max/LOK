import type { SidebarSection } from '../../types/vault';
import type { SettingsTab } from '../../components/vault/SettingsPage';

export type AuthSessionTransition =
  | 'signout'
  | 'new_or_changed_user'
  | 'same_user_refresh';

export interface MinimalAuthSession {
  user: {
    id: string;
  };
}

/**
 * Classifies an incoming Supabase auth session update relative to the currently
 * initialized user ID so routine token refreshes or tab-focus session checks
 * update tokens silently instead of tearing down loaded vault/UI state.
 */
export function classifyAuthSessionTransition(
  initializedUserId: string | null,
  nextSession: MinimalAuthSession | null
): AuthSessionTransition {
  if (!nextSession?.user?.id) {
    return 'signout';
  }
  if (initializedUserId && initializedUserId === nextSession.user.id) {
    return 'same_user_refresh';
  }
  return 'new_or_changed_user';
}

/**
 * Checks whether the configured inactivity auto-lock timeout has elapsed using
 * wall-clock timestamps rather than relying solely on setTimeout, which
 * browsers throttle or freeze in background tabs.
 */
export function hasInactivityLockExpired(
  lastActivityAtMs: number | null,
  autoLockMinutes: number,
  nowMs: number = Date.now()
): boolean {
  if (lastActivityAtMs === null || !Number.isFinite(lastActivityAtMs)) {
    return false;
  }
  const safeMinutes = Number.isFinite(autoLockMinutes) && autoLockMinutes > 0 ? autoLockMinutes : 1;
  const limitMs = safeMinutes * 60_000;
  return nowMs - lastActivityAtMs >= limitMs;
}

export const SAFE_NAV_STORAGE_KEY = 'lok-safe-nav-v1';

export type SafeSortMode = 'az' | 'za' | 'recent';

export interface SafeNavigationSnapshot {
  pathname: string;
  activeSection?: SidebarSection;
  settingsTab?: SettingsTab;
  sortMode?: SafeSortMode;
  scrollY?: number;
  updatedAt: number;
}

const VALID_SETTINGS_TABS = new Set<SettingsTab>([
  'profile',
  'appearance',
  'security',
  'sessions',
  'backups',
]);

const VALID_SORT_MODES = new Set<SafeSortMode>(['az', 'za', 'recent']);

function sanitizeSidebarSection(raw: unknown): SidebarSection | undefined {
  if (typeof raw !== 'string') return undefined;
  if (
    raw === 'overview' ||
    raw === 'all' ||
    raw === 'favorites' ||
    raw === 'recent' ||
    raw === 'generator' ||
    raw === 'security' ||
    raw === 'trash' ||
    raw === 'settings' ||
    raw === 'email' ||
    raw === 'social' ||
    raw === 'developer' ||
    raw === 'banking' ||
    raw === 'cards' ||
    raw === 'wifi' ||
    raw === 'api_keys' ||
    raw === 'college' ||
    raw === 'gaming' ||
    raw === 'notes' ||
    raw === 'personal'
  ) {
    return raw;
  }
  if (/^collection:[0-9a-f-]{1,64}$/i.test(raw)) {
    return raw as SidebarSection;
  }
  return undefined;
}

/**
 * Persists strictly non-sensitive navigation state (route, active sidebar section,
 * settings tab, list sort order, scroll position) in sessionStorage so a genuine
 * browser tab discard/reload restores navigation context without storing any
 * decrypted vault items, credentials, search terms, form inputs, passphrases,
 * or encryption keys.
 */
export function saveSafeNavigationState(
  snapshot: Omit<SafeNavigationSnapshot, 'updatedAt'> & { updatedAt?: number }
): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const existing = readAnySafeNavigationState();
    const merged: SafeNavigationSnapshot = {
      pathname: snapshot.pathname,
      activeSection:
        snapshot.activeSection !== undefined
          ? sanitizeSidebarSection(snapshot.activeSection)
          : existing?.activeSection,
      settingsTab:
        snapshot.settingsTab && VALID_SETTINGS_TABS.has(snapshot.settingsTab)
          ? snapshot.settingsTab
          : existing?.settingsTab,
      sortMode:
        snapshot.sortMode && VALID_SORT_MODES.has(snapshot.sortMode)
          ? snapshot.sortMode
          : existing?.sortMode,
      scrollY:
        typeof snapshot.scrollY === 'number' && Number.isFinite(snapshot.scrollY)
          ? Math.max(0, Math.round(snapshot.scrollY))
          : existing?.scrollY,
      updatedAt: snapshot.updatedAt ?? Date.now(),
    };
    window.sessionStorage.setItem(SAFE_NAV_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota or private-browsing failures
  }
}

function readAnySafeNavigationState(): SafeNavigationSnapshot | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(SAFE_NAV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.pathname !== 'string') {
      return null;
    }
    return {
      pathname: parsed.pathname,
      activeSection: sanitizeSidebarSection(parsed.activeSection),
      settingsTab: VALID_SETTINGS_TABS.has(parsed.settingsTab as SettingsTab)
        ? (parsed.settingsTab as SettingsTab)
        : undefined,
      sortMode: VALID_SORT_MODES.has(parsed.sortMode as SafeSortMode)
        ? (parsed.sortMode as SafeSortMode)
        : undefined,
      scrollY:
        typeof parsed.scrollY === 'number' && Number.isFinite(parsed.scrollY)
          ? Math.max(0, parsed.scrollY)
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function readSafeNavigationState(expectedPathname?: string): SafeNavigationSnapshot | null {
  const parsed = readAnySafeNavigationState();
  if (!parsed) return null;
  if (expectedPathname && parsed.pathname !== expectedPathname) {
    const bothVaultRoutes =
      (parsed.pathname === '/vault' || parsed.pathname === '/settings') &&
      (expectedPathname === '/vault' || expectedPathname === '/settings');
    if (!bothVaultRoutes) {
      return null;
    }
  }
  return parsed;
}

export function clearSafeNavigationState(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(SAFE_NAV_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
