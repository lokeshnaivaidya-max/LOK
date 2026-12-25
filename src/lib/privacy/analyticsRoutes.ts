import { PRODUCTION_ORIGIN, PUBLIC_INDEXABLE_ROUTES, type PublicIndexableRoute } from '../seo/seoMetadata.js';

export const GA_MEASUREMENT_ID = 'G-R8QMKMTLV4';
export const PRODUCTION_ANALYTICS_ORIGIN = PRODUCTION_ORIGIN;
export type AnalyticsRoute = Exclude<PublicIndexableRoute, '/generator'>;

// Exact allowlist, not a prefix. Generator and every account route are excluded.
export function isAnalyticsRoute(path: string): path is AnalyticsRoute {
  return path !== '/generator' && (PUBLIC_INDEXABLE_ROUTES as readonly string[]).includes(path);
}
