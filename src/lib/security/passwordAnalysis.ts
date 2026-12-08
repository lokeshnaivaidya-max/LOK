import type { BuiltInCategory, VaultItem } from '../../types/vault';
import { estimatePasswordStrength } from '../crypto/passwordGenerator';
import { formatDomainHost } from './validation';

export interface ReusedPasswordGroup {
  items: VaultItem[];
  count: number;
}

export interface DuplicateCredentialGroup {
  accountKey: string;
  items: VaultItem[];
  count: number;
}

export interface VaultSecurityReport {
  totalActive: number;
  favoriteCount: number;
  trashedCount: number;
  recentlyModified: VaultItem[];
  weakItems: Array<{ item: VaultItem; reason: string; entropyBits: number }>;
  reusedGroups: ReusedPasswordGroup[];
  reusedItemCount: number;
  duplicateGroups: DuplicateCredentialGroup[];
  duplicateItemCount: number;
  oldItems: Array<{ item: VaultItem; daysOld: number }>;
  categoryCounts: Record<BuiltInCategory, number>;
  credentialsWithPasswords: number;
  strongPasswordCount: number;
  healthScore: number;
}

const OLD_PASSWORD_DAYS = 180;
const MS_PER_DAY = 86_400_000;

function extractPrimarySecret(item: VaultItem): string {
  if (item.password) return item.password;
  if (item.apiKey) return item.apiKey;
  if (item.accessToken) return item.accessToken;
  return '';
}

export function analyzeVaultSecurity(
  items: VaultItem[],
  referenceNow: Date = new Date()
): VaultSecurityReport {
  const active = items.filter((item) => !item.trashedAt);
  const trashed = items.filter((item) => Boolean(item.trashedAt));

  const categoryCounts: Record<BuiltInCategory, number> = {
    email: 0,
    social: 0,
    developer: 0,
    banking: 0,
    cards: 0,
    wifi: 0,
    api_keys: 0,
    college: 0,
    gaming: 0,
    notes: 0,
    personal: 0,
  };

  const weakItems: VaultSecurityReport['weakItems'] = [];
  const oldItems: VaultSecurityReport['oldItems'] = [];
  const passwordBuckets = new Map<string, VaultItem[]>();
  const duplicateBuckets = new Map<string, VaultItem[]>();
  let credentialsWithPasswords = 0;
  let strongPasswordCount = 0;

  for (const item of active) {
    if (item.category in categoryCounts) {
      categoryCounts[item.category] += 1;
    }

    const host = formatDomainHost(item.websiteUrl).toLowerCase();
    const acct = (item.username || item.email).trim().toLowerCase();
    if (acct && (host || item.title.trim())) {
      const dupKey = `${host || item.title.trim().toLowerCase()} · ${acct}`;
      const bucket = duplicateBuckets.get(dupKey) ?? [];
      bucket.push(item);
      duplicateBuckets.set(dupKey, bucket);
    }

    const secret = extractPrimarySecret(item);
    if (secret) {
      credentialsWithPasswords += 1;
      const strength = estimatePasswordStrength(secret);
      if (strength.score >= 3) {
        strongPasswordCount += 1;
      } else {
        weakItems.push({
          item,
          reason:
            secret.length < 12
              ? `Short credential (${secret.length} chars)`
              : strength.guidance,
          entropyBits: strength.entropyBits,
        });
      }

      const existing = passwordBuckets.get(secret) ?? [];
      existing.push(item);
      passwordBuckets.set(secret, existing);

      const pwdUpdatedMs = Date.parse(item.passwordUpdatedAt || item.updatedAt);
      if (!Number.isNaN(pwdUpdatedMs)) {
        const daysOld = Math.floor((referenceNow.getTime() - pwdUpdatedMs) / MS_PER_DAY);
        if (daysOld >= OLD_PASSWORD_DAYS) {
          oldItems.push({ item, daysOld });
        }
      }
    }
  }

  const reusedGroups: ReusedPasswordGroup[] = [];
  let reusedItemCount = 0;
  for (const group of passwordBuckets.values()) {
    if (group.length > 1) {
      reusedGroups.push({ items: group, count: group.length });
      reusedItemCount += group.length;
    }
  }

  const duplicateGroups: DuplicateCredentialGroup[] = [];
  let duplicateItemCount = 0;
  for (const [accountKey, group] of duplicateBuckets.entries()) {
    if (group.length > 1) {
      duplicateGroups.push({ accountKey, items: group, count: group.length });
      duplicateItemCount += group.length;
    }
  }

  const recentlyModified = [...active]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 6);

  // Compute deterministic local vault health score (0-100)
  let healthScore = 100;
  if (credentialsWithPasswords > 0) {
    const weakPenalty = Math.min(45, weakItems.length * 12);
    const reusedPenalty = Math.min(35, reusedGroups.length * 10);
    const oldPenalty = Math.min(15, oldItems.length * 3);
    const dupPenalty = Math.min(10, duplicateGroups.length * 3);
    healthScore = Math.max(5, 100 - weakPenalty - reusedPenalty - oldPenalty - dupPenalty);
  }

  return {
    totalActive: active.length,
    favoriteCount: active.filter((i) => i.favorite).length,
    trashedCount: trashed.length,
    recentlyModified,
    weakItems: weakItems.sort((a, b) => a.entropyBits - b.entropyBits),
    reusedGroups,
    reusedItemCount,
    duplicateGroups,
    duplicateItemCount,
    oldItems: oldItems.sort((a, b) => b.daysOld - a.daysOld),
    categoryCounts,
    credentialsWithPasswords,
    strongPasswordCount,
    healthScore,
  };
}
