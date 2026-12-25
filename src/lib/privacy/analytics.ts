import { isNonProductionPreviewHost } from '../../components/seo/SeoHeadSync';
import { PUBLIC_INDEXABLE_ROUTES } from '../seo/seoMetadata';

export const GA_MEASUREMENT_ID = 'G-R8QMKMTLV4';
export const GA_SCRIPT_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
export const PRODUCTION_ANALYTICS_ORIGIN = 'https://lok-snowy.vercel.app';

const GA_DISABLE_KEY = `ga-disable-${GA_MEASUREMENT_ID}` as const;

const EXCLUDED_ROUTE_PREFIXES = [
  '/generator',
  '/auth',
  '/onboarding',
  '/vault',
  '/settings',
  '/403',
  '/offline',
  '/not-found',
] as const;

const EXCLUDED_SEARCH_PARAMS = [
  'code',
  'error_description',
  'access_token',
  'refresh_token',
  'token_hash',
  'recovery',
] as const;

export interface SanitizedPageViewPayload {
  page_title: string;
  page_path: string;
  page_location: string;
  send_to: string;
}

export interface SyncPublicAnalyticsOptions {
  pathname: string;
  search?: string;
  hash?: string;
  analyticsConsent: boolean;
  pageTitle?: string;
}

export interface AnalyticsGlobalWindow {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  location: {
    hostname: string;
    origin: string;
    protocol: string;
  };
  [key: string]: unknown;
}

export interface AnalyticsDocument {
  cookie: string;
  title?: string;
  head: {
    querySelector: (selector: string) => Element | null;
    appendChild: (node: Node) => Node;
  };
  createElement: (tagName: string) => HTMLScriptElement;
}

let initializedGtag = false;
let lastTrackedPageKey: string | null = null;

function normalizeAnalyticsPathname(rawPathname: string): string {
  const trimmed = rawPathname.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutQueryOrHash = trimmed.split(/[?#]/, 1)[0] || '/';
  return withoutQueryOrHash.length > 1 && withoutQueryOrHash.endsWith('/')
    ? withoutQueryOrHash.slice(0, -1)
    : withoutQueryOrHash;
}

function hasExcludedParams(rawSegment: string, prefix: '?' | '#'): boolean {
  const trimmed = rawSegment.trim();
  if (!trimmed) return false;
  const body = trimmed.startsWith(prefix) ? trimmed.slice(1) : trimmed;
  if (!body) return false;
  const params = new URLSearchParams(body);
  if (EXCLUDED_SEARCH_PARAMS.some((key) => params.has(key))) {
    return true;
  }
  return params.get('type') === 'recovery';
}

export function isPublicAnalyticsRoute(pathname: string, search = '', hash = ''): boolean {
  const normalizedPath = normalizeAnalyticsPathname(pathname);

  if (
    EXCLUDED_ROUTE_PREFIXES.some(
      (prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
    )
  ) {
    return false;
  }

  if (!(PUBLIC_INDEXABLE_ROUTES as readonly string[]).includes(normalizedPath)) {
    return false;
  }

  if (hasExcludedParams(search, '?') || hasExcludedParams(hash, '#')) {
    return false;
  }

  return true;
}

export function isAnalyticsHostEligible(hostname: string): boolean {
  if (!hostname) return false;
  return !isNonProductionPreviewHost(hostname);
}

export function buildSanitizedPageViewPayload(
  pathname: string,
  origin: string,
  title: string
): SanitizedPageViewPayload {
  const cleanPath = normalizeAnalyticsPathname(pathname);
  const cleanOrigin = (origin || PRODUCTION_ANALYTICS_ORIGIN).replace(/\/+$/, '');
  return {
    page_title: title || 'LOK',
    page_path: cleanPath,
    page_location: `${cleanOrigin}${cleanPath}`,
    send_to: GA_MEASUREMENT_ID,
  };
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

export function resetAnalyticsRuntimeForTests(): void {
  initializedGtag = false;
  lastTrackedPageKey = null;
}

function getAnalyticsRuntime(
  win?: AnalyticsGlobalWindow,
  doc?: AnalyticsDocument
): { win: AnalyticsGlobalWindow; doc: AnalyticsDocument } | null {
  const resolvedWin =
    win ?? (typeof window !== 'undefined' ? (window as unknown as AnalyticsGlobalWindow) : undefined);
  const resolvedDoc =
    doc ?? (typeof document !== 'undefined' ? (document as unknown as AnalyticsDocument) : undefined);
  if (!resolvedWin || !resolvedDoc) return null;
  return { win: resolvedWin, doc: resolvedDoc };
}

// Security boundary: no third-party executable code may run on the vault's origin,
// even on public pages. A script on that origin could access persisted auth
// tokens and observe other same-origin contexts. Retire legacy cookies without
// touching essential account storage.
export function syncPublicAnalytics(
  _options: SyncPublicAnalyticsOptions,
  env?: { win?: AnalyticsGlobalWindow; doc?: AnalyticsDocument }
): 'disabled' {
  const runtime = getAnalyticsRuntime(env?.win, env?.doc);
  if (!runtime) return 'disabled';
  const { win, doc } = runtime;
  win[GA_DISABLE_KEY] = true;
  if (typeof win.gtag === 'function') {
    win.gtag('consent', 'update', {
      analytics_storage: 'denied', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied',
    });
  }
  clearGoogleAnalyticsCookies(doc, win.location.hostname);
  return 'disabled';
}
