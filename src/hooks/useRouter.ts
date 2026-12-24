import { useCallback, useEffect, useState } from 'react';

export type AppRoute =
  | '/'
  | '/auth'
  | '/auth/callback'
  | '/onboarding'
  | '/vault'
  | '/settings'
  | '/privacy'
  | '/terms'
  | '/cookies'
  | '/disclaimer'
  | '/acceptable-use'
  | '/security'
  | '/copyright'
  | '/help'
  | '/generator'
  | '/contact'
  | '/403'
  | '/offline'
  | '/not-found'
  | '/__dev/brand-audit';

export function normalizePath(rawPathname: string): AppRoute {
  const pathname = rawPathname !== '/' && rawPathname.endsWith('/')
    ? rawPathname.slice(0, -1)
    : rawPathname;

  if (pathname === '' || pathname === '/') return '/';
  if (import.meta.env?.DEV && pathname === '/__dev/brand-audit') return '/__dev/brand-audit';
  if (pathname === '/auth/callback') return '/auth/callback';
  if (pathname === '/auth') return '/auth';
  if (pathname === '/onboarding') return '/onboarding';
  if (pathname === '/vault' || pathname.startsWith('/vault/')) return '/vault';
  if (pathname === '/settings') return '/settings';
  if (pathname === '/privacy') return '/privacy';
  if (pathname === '/terms') return '/terms';
  if (pathname === '/cookies') return '/cookies';
  if (pathname === '/disclaimer') return '/disclaimer';
  if (pathname === '/acceptable-use') return '/acceptable-use';
  if (pathname === '/security') return '/security';
  if (pathname === '/copyright') return '/copyright';
  if (pathname === '/help') return '/help';
  if (pathname === '/generator') return '/generator';
  if (pathname === '/contact') return '/contact';
  if (pathname === '/403') return '/403';
  if (pathname === '/offline') return '/offline';
  return '/not-found';
}

export function useRouter() {
  const [pathname, setPathname] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [search, setSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
      setSearch(window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const url = new URL(to, window.location.origin);
    // Isolate secret-bearing documents from public analytics code that may
    // have previously executed. Auth-to-vault SPA navigation remains intact.
    const isolated = (path: string) => /^\/(?:auth|onboarding|vault|settings)(?:\/|$)/.test(path);
    const current = window.location.pathname;
    const separateDocument = (normalizePath(current) === '/generator') !== (normalizePath(url.pathname) === '/generator') ||
      isolated(current) !== isolated(url.pathname);
    if (separateDocument) {
      const local = `${url.pathname}${url.search}${url.hash}`;
      if (replace) window.location.replace(local);
      else window.location.assign(local);
      return;
    }
    if (replace) {
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } else {
      window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    setPathname(normalizePath(url.pathname));
    setSearch(url.search);
    if (url.hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(url.hash.slice(1));
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  return { pathname, search, navigate };
}
