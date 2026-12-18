import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { ThemePreference } from '../types/vault';

const STORAGE_KEY = 'lok-theme-preference';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'light',
  resolvedTheme: 'light',
  setPreference: () => {},
});

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'light';
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
    return 'light';
  });

  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(getSystemTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      if (e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'system') {
        setPreferenceState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const resolvedTheme: 'light' | 'dark' = preference === 'system' ? systemTheme : preference;

  useLayoutEffect(() => {
    const root = document.documentElement;
    const dark = resolvedTheme === 'dark';
    const apply = () => {
      root.setAttribute('data-theme', dark ? 'black' : 'light');
      root.classList.toggle('dark', dark);
    };
    if (!root.classList.contains('lok-theme-ready')) {
      apply();
      const raf = requestAnimationFrame(() => root.classList.add('lok-theme-ready'));
      return () => cancelAnimationFrame(raf);
    }
    if (root.classList.contains('dark') === dark) return;
    if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply();
      return;
    }

    const button = document.querySelector('[data-theme-switch]:focus') ??
      document.querySelector('[data-theme-switch]');
    const rect = button?.getBoundingClientRect();
    const visible = rect && rect.width && rect.bottom > 0 && rect.top < innerHeight;
    const x = visible ? rect.left + rect.width / 2 : innerWidth / 2;
    const y = visible ? rect.top + rect.height / 2 : innerHeight / 2;
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
    if (!document.startViewTransition) {
      root.classList.add('theme-fade');
      apply();
      const timer = window.setTimeout(() => root.classList.remove('theme-fade'), 500);
      return () => {
        clearTimeout(timer);
        root.classList.remove('theme-fade');
      };
    }

    root.style.setProperty('--theme-origin', x + 'px ' + y + 'px');
    root.style.setProperty('--theme-radius', radius + 'px');
    root.classList.add('theme-wave');
    let cancelled = false;
    const transition = document.startViewTransition(() => {
      if (!cancelled) apply();
    });
    const clear = () => {
      root.classList.remove('theme-wave');
      root.style.removeProperty('--theme-origin');
      root.style.removeProperty('--theme-radius');
    };
    transition.ready.catch(() => {}); // A second toggle may skip the first animation.
    transition.finished.then(() => {
      if (!cancelled) clear();
    }, () => {
      if (!cancelled) { apply(); clear(); }
    });
    return () => {
      cancelled = true;
      transition.skipTransition();
      clear();
    };
  }, [resolvedTheme]);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference }),
    [preference, resolvedTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme() {
  return useContext(ThemeContext);
}
