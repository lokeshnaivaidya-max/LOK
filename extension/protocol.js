// Shared by the browser companion and web vault; no browser or network side effects.
export const LOK_ORIGIN = 'https://lok-snowy.vercel.app';
export const BRIDGE_KIND = 'lok-extension-v1-request';

/** @param {unknown} input @param {boolean} [allowBare] */
export function httpsOrigin(input, allowBare = false) {
  if (typeof input !== 'string' || !input.trim() || input.length > 2048) return null;
  const value = input.trim();
  if (/\s|[\u0000-\u001f\u007f]|\\/.test(value)) return null;
  try {
    const url = new URL(allowBare && !/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? 'https://' + value : value);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.') ||
        url.hostname.endsWith('.') || url.origin === LOK_ORIGIN) return null;
    return url.origin;
  } catch { return null; }
}

/** @param {unknown} stored @param {unknown} target */
export function matchesOrigin(stored, target) {
  const origin = httpsOrigin(target);
  return origin !== null && httpsOrigin(stored, true) === origin;
}

/** @param {any} item @param {string} origin */
export function eligibleLogin(item, origin) {
  return item && !item.trashedAt && typeof item.password === 'string' && !!item.password &&
    ['login', 'financial', 'developer', 'college', 'gaming', 'personal'].includes(item.type) &&
    !['api_keys', 'cards', 'wifi', 'notes'].includes(item.category) &&
    matchesOrigin(item.websiteUrl, origin);
}
