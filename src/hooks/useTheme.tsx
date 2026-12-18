import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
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

// A small arrival-time map models ink wicking through uneven paper.
// Only the mask is drawn here. The browser composites the two page views.
function inkMask(x: number, y: number) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 440 / Math.max(innerWidth, innerHeight));
  const w = (canvas.width = Math.max(1, Math.round(innerWidth * scale)));
  const h = (canvas.height = Math.max(1, Math.round(innerHeight * scale)));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const pixels = ctx.createImageData(w, h);
  const times = new Float32Array(w * h);
  const grain = Float32Array.from({ length: 65536 }, () => Math.random() - 0.5);
  const at = (a: number, b: number) => grain[(a & 255) + ((b & 255) << 8)];
  const smooth = (n: number) => n * n * (3 - 2 * n);
  function noise(a: number, b: number) {
    const i = Math.floor(a),
      j = Math.floor(b);
    const dx = smooth(a - i),
      dy = smooth(b - j);
    return (
      (1 - dy) * ((1 - dx) * at(i, j) + dx * at(i + 1, j)) +
      dy * ((1 - dx) * at(i, j + 1) + dx * at(i + 1, j + 1))
    );
  }
  const size = Math.max(w, h);
  let last = 0;
  for (let i = 0; i < times.length; i++) {
    const u = i % w,
      v = Math.floor(i / w);
    const distance = Math.hypot(u - x * scale, v - y * scale) / size;
    let paper = 0;
    for (let freq = 4, weight = 0.53; freq <= 256; freq *= 2, weight *= 0.56) {
      paper += weight * noise((u * freq) / size + freq * 0.31, (v * freq) / size + freq * 0.73);
    }
    times[i] = distance + paper * Math.min(1, distance * 2.1);
    last = Math.max(last, times[i]);
  }
  return (progress: number) => {
    const edge = progress * (last + 0.04) - 0.02;
    for (let i = 0; i < times.length; i++) {
      pixels.data[i * 4 + 3] = 255 * Math.max(0, Math.min(1, 0.5 + (edge - times[i]) * 65));
    }
    ctx.putImageData(pixels, 0, 0);
    return 'url("' + canvas.toDataURL() + '")';
  };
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

    const button =
      document.querySelector('[data-theme-switch]:focus') ??
      document.querySelector('[data-theme-switch]');
    const rect = button?.getBoundingClientRect();
    const visible = rect && rect.width && rect.bottom > 0 && rect.top < innerHeight;
    const x = visible ? rect.left + rect.width / 2 : innerWidth / 2;
    const y = visible ? rect.top + rect.height / 2 : innerHeight / 2;
    const mask = typeof document.startViewTransition === 'function' ? inkMask(x, y) : null;
    if (!mask) {
      root.classList.add('theme-fade');
      apply();
      const timer = window.setTimeout(() => root.classList.remove('theme-fade'), 500);
      return () => {
        clearTimeout(timer);
        root.classList.remove('theme-fade');
      };
    }

    let frame = 0;
    root.style.setProperty('--ink-mask', mask(0));
    root.classList.add('theme-ink');
    let cancelled = false;
    const transition = document.startViewTransition(() => {
      if (!cancelled) apply();
    });
    const clear = () => {
      cancelAnimationFrame(frame);
      root.classList.remove('theme-ink');
      root.style.removeProperty('--ink-mask');
    };
    transition.ready.then(
      () => {
        if (cancelled) return;
        const start = performance.now();
        const spread = (now: number) => {
          const p = Math.min(1, Math.max(0, (now - start) / 1080));
          root.style.setProperty('--ink-mask', mask(1 - (1 - p) ** 1.35));
          if (p < 1) frame = requestAnimationFrame(spread);
        };
        frame = requestAnimationFrame(spread);
      },
      () => {},
    ); // Interrupted by another toggle.
    transition.finished.then(
      () => {
        if (!cancelled) clear();
      },
      () => {
        if (!cancelled) {
          apply();
          clear();
        }
      },
    );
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
    [preference, resolvedTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme() {
  return useContext(ThemeContext);
}
