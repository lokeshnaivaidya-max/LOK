import { useEffect } from 'react';
import type { AppRoute } from '../../hooks/useRouter';
import {
  OG_IMAGE_URL,
  SITE_NAME,
  buildStructuredDataGraph,
  getRouteSeoMetadata,
  type AnySeoRoute,
} from '../../lib/seo/seoMetadata';

function upsertMetaByName(name: string, content: string | null) {
  let el = document.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertMetaByProperty(property: string, content: string | null) {
  let el = document.head.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null;
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string | null) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertStructuredData(graph: Record<string, unknown> | null) {
  const existing = document.head.querySelector('script[data-lok-seo="jsonld"]');
  if (!graph) {
    if (existing) existing.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.setAttribute('type', 'application/ld+json');
  script.setAttribute('data-lok-seo', 'jsonld');
  script.textContent = JSON.stringify(graph);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export function isNonProductionPreviewHost(hostname: string): boolean {
  if (!hostname) return false;
  if (hostname === 'lok-snowy.vercel.app') return false;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return false;
  return true;
}

export function SeoHeadSync({ pathname }: { pathname: AppRoute }) {
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const seoRoute: AnySeoRoute = pathname === '/__dev/brand-audit' ? '/not-found' : pathname;
    const forceNoIndex = isNonProductionPreviewHost(window.location.hostname);
    const seo = getRouteSeoMetadata(seoRoute, forceNoIndex);

    document.documentElement.lang = 'en';
    document.title = seo.title;

    upsertMetaByName('description', seo.description);
    upsertMetaByName('robots', seo.robots);
    upsertCanonical(seo.canonicalUrl);

    upsertMetaByProperty('og:type', seo.ogType);
    upsertMetaByProperty('og:site_name', SITE_NAME);
    upsertMetaByProperty('og:locale', 'en_US');
    upsertMetaByProperty('og:title', seo.title);
    upsertMetaByProperty('og:description', seo.description);
    upsertMetaByProperty('og:url', seo.canonicalUrl);
    upsertMetaByProperty('og:image', OG_IMAGE_URL);
    upsertMetaByProperty('og:image:width', '1200');
    upsertMetaByProperty('og:image:height', '630');
    upsertMetaByProperty('og:image:alt', seo.ogImageAlt);

    upsertMetaByName('twitter:card', 'summary_large_image');
    upsertMetaByName('twitter:title', seo.title);
    upsertMetaByName('twitter:description', seo.description);
    upsertMetaByName('twitter:image', OG_IMAGE_URL);
    upsertMetaByName('twitter:image:alt', seo.ogImageAlt);

    const googleVerify = (import.meta.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();
    const bingVerify = (import.meta.env.VITE_BING_SITE_VERIFICATION || '').trim();
    if (googleVerify) upsertMetaByName('google-site-verification', googleVerify);
    if (bingVerify) upsertMetaByName('msvalidate.01', bingVerify);

    upsertStructuredData(forceNoIndex ? null : buildStructuredDataGraph(seoRoute));
  }, [pathname]);

  return null;
}
