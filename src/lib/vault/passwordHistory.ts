import type { PasswordHistoryEntry, UserPreferences } from '../../types/vault';

export const DEFAULT_PASSWORD_HISTORY_LIMIT = 5;
export const MAX_PASSWORD_HISTORY_LIMIT = 25;

export function normalizeHistoryLimit(limit?: number): number {
  if (!limit || !Number.isFinite(limit)) return DEFAULT_PASSWORD_HISTORY_LIMIT;
  return Math.max(1, Math.min(MAX_PASSWORD_HISTORY_LIMIT, Math.floor(limit)));
}

export function buildUpdatedPasswordHistory(opts: {
  previousPassword: string | undefined;
  nextPassword: string;
  existingHistory?: PasswordHistoryEntry[];
  enabled?: boolean;
  limit?: number;
  changedAtIso?: string;
}): PasswordHistoryEntry[] {
  const currentHistory = Array.isArray(opts.existingHistory) ? [...opts.existingHistory] : [];
  if (opts.enabled === false) {
    return currentHistory;
  }

  const prev = opts.previousPassword ?? '';
  const next = opts.nextPassword ?? '';

  if (!prev || prev === next) {
    return currentHistory.slice(0, normalizeHistoryLimit(opts.limit));
  }

  const entry: PasswordHistoryEntry = {
    id: globalThis.crypto.randomUUID(),
    password: prev,
    changedAt: opts.changedAtIso || new Date().toISOString(),
  };

  return [entry, ...currentHistory].slice(0, normalizeHistoryLimit(opts.limit));
}

export function deletePasswordHistoryEntry(
  history: PasswordHistoryEntry[] | undefined,
  entryId: string
): PasswordHistoryEntry[] {
  if (!Array.isArray(history)) return [];
  return history.filter((item) => item.id !== entryId);
}

export function enforceHistoryPreferences(
  history: PasswordHistoryEntry[] | undefined,
  prefs: Pick<UserPreferences, 'passwordHistoryEnabled' | 'passwordHistoryLimit'>
): PasswordHistoryEntry[] {
  if (!Array.isArray(history)) return [];
  if (!prefs.passwordHistoryEnabled) return history;
  return history.slice(0, normalizeHistoryLimit(prefs.passwordHistoryLimit));
}
