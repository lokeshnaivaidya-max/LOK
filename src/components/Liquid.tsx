import { useEffect, useMemo, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { useTheme } from '../hooks/useTheme';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const TRACK = 92;
const THUMB = 36;
const PAD = (46 - THUMB) / 2;

const SHUT_X = PAD;
const OPEN_X = TRACK - THUMB - PAD;
const MID_X = (SHUT_X + OPEN_X) / 2;

export function Toggle({
  stretch = 36,
  speed = 50,
  checked,
  onChange,
  compact = false,
  ariaLabel = 'Liquid toggle',
}: {
  stretch?: number;
  speed?: number;
  checked?: boolean;
  onChange?: (next: boolean) => void;
  compact?: boolean;
  ariaLabel?: string;
} = {}) {
  const isControlled = checked !== undefined;
  const [internalOn, setInternalOn] = useState(Boolean(checked));
  const on = isControlled ? checked : internalOn;

  const [held, setHeld] = useState(false);
  const [hot, setHot] = useState(false);

  const rail = useRef<HTMLButtonElement | null>(null);
  const grip = useRef<{ id: number; grab: number | null; moved: boolean } | null>(null);
  const onRef = useRef(on);
  onRef.current = on;

  const commitOn = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(onRef.current) : next;
    if (!isControlled) {
      setInternalOn(resolved);
    }
    if (resolved !== onRef.current) {
      onChange?.(resolved);
    }
  };

  const x = useMotionValue<number>(on ? OPEN_X : SHUT_X);
  const vel = useVelocity(x);
  const eased = useSpring(vel, { stiffness: 380, damping: 34, mass: 0.6 });

  const lengthen = (v: number) =>
    1 + Math.min(0.4, Math.abs(v) / 600) * (clamp(stretch, 0, 100) / 100);

  const swell = useSpring(hot ? 1.035 : 1, {
    stiffness: 380,
    damping: 34,
    mass: 0.6,
  });

  useEffect(() => {
    swell.set(hot ? 1.035 : 1);
  }, [hot, swell]);

  const wide = useTransform([eased, swell], (values: number[]) => {
    const [v, s] = values;
    return lengthen(v) * s;
  });
  const tall = useTransform([eased, swell], (values: number[]) => {
    const [v, s] = values;
    return s / lengthen(v);
  });

  const settle = useMemo(
    () => ({
      type: 'spring' as const,
      stiffness: 170 - (50 - speed) * 1.1,
      damping: 21.5,
      mass: 0.9,
    }),
    [speed]
  );

  useEffect(() => {
    if (held) return;
    const run = animate(x, on ? OPEN_X : SHUT_X, settle);
    return () => run.stop();
  }, [on, held, x, settle]);

  const local = (clientX: number) => {
    const el = rail.current;
    if (!el) return 0;
    const b = el.getBoundingClientRect();
    const k = b.width / (el.offsetWidth || b.width) || 1;
    return (clientX - b.left) / k;
  };

  const down = (e: React.PointerEvent) => {
    grip.current = { id: e.pointerId, grab: null, moved: false };
    setHeld(true);
    try {
      rail.current?.setPointerCapture(e.pointerId);
    } catch {
      /* not live */
    }
  };

  const move = (e: React.PointerEvent) => {
    const g = grip.current;
    if (!g || g.id !== e.pointerId) return;
    const at = local(e.clientX);
    if (g.grab === null) g.grab = at - x.get();
    const next = clamp(at - g.grab, SHUT_X, OPEN_X);
    if (Math.abs(next - x.get()) > 0.4) g.moved = true;
    x.set(next);
    const past = next > MID_X;
    if (past !== onRef.current) {
      commitOn(past);
    }
  };

  const up = (e: React.PointerEvent) => {
    const g = grip.current;
    if (!g) return;
    grip.current = null;
    try {
      rail.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      /* never captured */
    }
    if (!g.moved) {
      commitOn((v) => !v);
    }
    setHeld(false);
  };

  return (
    <div
      className={compact ? 'liq-well liq-well--compact' : 'liq-well'}
      style={{ '--liq-thumb': `${THUMB}px` } as React.CSSProperties}
    >
      <button
        ref={rail}
        type="button"
        className="liq-sw"
        data-on={on}
        role="switch"
        aria-checked={on}
        aria-label={ariaLabel}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
        onKeyDown={(e) => {
          if (e.key !== ' ' && e.key !== 'Enter') return;
          e.preventDefault();
          commitOn((v) => !v);
        }}
      >
        <span className="liq-sw-blobs" aria-hidden="true">
          <motion.span className="liq-thumb" style={{ x, scaleX: wide, scaleY: tall }} />
        </span>
      </button>
    </div>
  );
}

export function ThemeToggle({ compact = true }: { compact?: boolean }) {
  const { resolvedTheme, setPreference } = useTheme();
  const isBlack = resolvedTheme === 'dark';

  return (
    <Toggle
      checked={isBlack}
      onChange={(next) => setPreference(next ? 'dark' : 'light')}
      compact={compact}
      ariaLabel={isBlack ? 'Switch to light theme' : 'Switch to black theme'}
    />
  );
}
