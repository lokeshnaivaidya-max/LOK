// Notification deduplication only. This identifier is never used to authorize
// a session, bypass MFA, unlock a vault, or decide whether a session is revoked.
export const BROWSER_NOTIFICATION_KEY = 'lok-notification-browser-v1';
type BrowserStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function getNotificationBrowserId(storage: BrowserStorage, createId = () => crypto.randomUUID()): string {
  const old = storage.getItem(BROWSER_NOTIFICATION_KEY);
  if (old && /^[0-9a-f-]{36}$/i.test(old)) return old;
  const id = createId();
  storage.setItem(BROWSER_NOTIFICATION_KEY, id);
  return storage.getItem(BROWSER_NOTIFICATION_KEY) || id;
}

export async function browserNotificationDedupKey(userId: string, browserId: string): Promise<string> {
  const bytes = new TextEncoder().encode('lok:browser-notification:v1:' + userId + ':' + browserId);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return 'newdev:v2:' + Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
}
