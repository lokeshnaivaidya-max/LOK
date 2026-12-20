import React, { useEffect, useRef } from 'react';
import { mountWave } from './vaultWave';

// Decorative only. No account or credential data is passed to the canvas.
export function VaultArt({ compact = false }: { compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (canvas) return mountWave(canvas);
  }, []);
  const wave = <canvas aria-hidden="true" ref={ref} className="lok-wave" />;
  if (compact) return wave;
  return (
    <div className="lok-art" aria-hidden="true">
      {wave}
      <span>
        Lock.
        <br />
        Organize.
        <br />
        Keep.
      </span>
    </div>
  );
}
