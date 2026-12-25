import { GA_MEASUREMENT_ID, PRODUCTION_ANALYTICS_ORIGIN, isAnalyticsRoute } from './analyticsRoutes';
export { GA_MEASUREMENT_ID, PRODUCTION_ANALYTICS_ORIGIN } from './analyticsRoutes';

declare const __LOK_PUBLIC_ANALYTICS_ENABLED__: boolean;
export const PUBLIC_ANALYTICS_AVAILABLE =
  typeof __LOK_PUBLIC_ANALYTICS_ENABLED__ !== 'undefined' && __LOK_PUBLIC_ANALYTICS_ENABLED__;

const GA_DISABLE_KEY = `ga-disable-${GA_MEASUREMENT_ID}` as const;

export interface SyncPublicAnalyticsOptions {
  pathname: string;
  search?: string;
  hash?: string;
  analyticsConsent: boolean;
}
export interface AnalyticsGlobalWindow {
  location: { hostname: string; origin: string; protocol: string };
  crypto?: Pick<Crypto, 'randomUUID'>;
  fetch?: typeof fetch;
  [key: string]: unknown;
}
export type AnalyticsDocument = Pick<Document, 'cookie'>;

// All query strings and fragments are excluded, not merely known auth parameters.
export function isPublicAnalyticsRoute(pathname: string, search = '', hash = ''): boolean {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return !search && !hash && isAnalyticsRoute(normalized);
}

export function isAnalyticsHostEligible(hostname: string): boolean {
  return hostname === new URL(PRODUCTION_ANALYTICS_ORIGIN).hostname;
}

export function clearGoogleAnalyticsCookies(
  doc: Pick<Document, 'cookie'> | undefined = typeof document !== 'undefined' ? document : undefined,
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : ''
): void {
  if (!doc) return;
  const cookieNames = doc.cookie
    .split(';')
    .map((part) => part.trim().split('=')[0]?.trim() || '')
    .filter((name) => name === '_ga' || name === '_gid' || name === '_gat' || name.startsWith('_ga_'));

  if (cookieNames.length === 0) return;

  const domainCandidates = new Set<string>(['']);
  if (hostname && hostname !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    const parts = hostname.split('.');
    for (let i = 0; i <= parts.length - 2; i += 1) {
      const candidate = parts.slice(i).join('.');
      domainCandidates.add(candidate);
      domainCandidates.add(`.${candidate}`);
    }
  }

  const expired = 'Thu, 01 Jan 1970 00:00:00 GMT';
  for (const name of cookieNames) {
    for (const domain of domainCandidates) {
      const domainAttr = domain ? `; domain=${domain}` : '';
      doc.cookie = `${name}=; expires=${expired}; max-age=0; path=/${domainAttr}; SameSite=Lax`;
    }
  }
}


// Limited, unlinkable to an account: a new random handle per public document,
// reset on opt-out or when leaving eligibility. Never persisted in storage.
let publicDocumentId: string | null = null;
let lastPage: string | null = null;
export function resetAnalyticsRuntimeForTests(): void {
  publicDocumentId = null;
  lastPage = null;
}

/** The browser never contacts Google. Only a fixed first-party endpoint receives allowed paths. */
export function syncPublicAnalytics(
  options: SyncPublicAnalyticsOptions,
  env?: { win?: AnalyticsGlobalWindow; doc?: AnalyticsDocument }
): 'disabled' | 'duplicate' | 'queued' {
  const win = env?.win ?? (typeof window !== 'undefined' ? window as unknown as AnalyticsGlobalWindow : undefined);
  const doc = env?.doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (!win || !doc) return 'disabled';
  // Older builds used gtag; keep it disabled and clear its cookies.
  win[GA_DISABLE_KEY] = true;
  clearGoogleAnalyticsCookies(doc, win.location.hostname);
  if (!options.analyticsConsent || win.location.origin !== PRODUCTION_ANALYTICS_ORIGIN ||
      !isAnalyticsHostEligible(win.location.hostname) || win.location.protocol !== 'https:' ||
      !isPublicAnalyticsRoute(options.pathname, options.search, options.hash) ||
      !win.crypto?.randomUUID || !win.fetch) {
    resetAnalyticsRuntimeForTests();
    return 'disabled';
  }
  const pathname = options.pathname === '/' ? '/' : options.pathname.replace(/\/$/, '');
  if (lastPage === pathname) return 'duplicate';
  publicDocumentId ??= win.crypto.randomUUID();
  lastPage = pathname;
  // Never include credentials, location query/fragment, title DOM, referrer,
  // user agent, account metadata, vault data, or a persistent browser identifier.
  void win.fetch('/api/public-analytics', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
    redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: pathname, documentId: publicDocumentId }),
  }).catch(() => { /* Analytics must not affect the site or retry in the background. */ });
  return 'queued';
}
