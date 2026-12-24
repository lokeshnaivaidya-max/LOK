import { useEffect, useState } from 'react';

/** Local UI timing only. No telemetry, storage, secret values, or artificial progress. */
export function useElapsedSeconds(active: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    setElapsed(0);
    if (!active) return;
    const start = performance.now();
    const tick = () => setElapsed(Math.floor((performance.now() - start) / 1000));
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active]);
  return active ? elapsed : 0;
}
