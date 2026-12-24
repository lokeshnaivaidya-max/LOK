export const TRASH_RECOVERY_DAYS = 30;
const DAY = 86_400_000;

/** The server still retains encrypted trash. No automatic delete until an
 * explicitly approved and tested retention policy is deployed. */
export function getTrashRetention(trashedAt: string | null, now = Date.now()) {
  if (!trashedAt) return null;
  const timestamp = Date.parse(trashedAt);
  if (!Number.isFinite(timestamp)) return null;
  const expiresAt = timestamp + TRASH_RECOVERY_DAYS * DAY;
  const daysRemaining = Math.min(TRASH_RECOVERY_DAYS, Math.max(0, Math.ceil((expiresAt - now) / DAY)));
  return { expiresAt, daysRemaining, eligibleForDeletion: now >= expiresAt };
}
