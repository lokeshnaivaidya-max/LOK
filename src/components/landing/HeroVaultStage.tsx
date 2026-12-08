import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Lock, LockOpen } from 'lucide-react';
import { VaultLockMechanism } from '../motion/MotionPrimitives';
import { ServiceMonogramBadge } from '../branding/LokLogo';

export const HeroVaultStage: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [locked, setLocked] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduce || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx * 12, y: ny * 10 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const cards = [
    {
      title: 'GitHub',
      category: 'developer' as const,
      meta: 'Developer · SSH & Recovery',
      plaintext: 'lok-engineer',
      cipher: 'a8f1·9c04·e3b7·441d',
      pos: 'top-5 left-5',
      depth: 1.1,
    },
    {
      title: 'Meridian Checking',
      category: 'banking' as const,
      meta: 'Banking · Vaulted Account',
      plaintext: '•••• 4821',
      cipher: '7c2e·0b91·f540·8a19',
      pos: 'bottom-4 right-5',
      depth: 1.25,
    },
    {
      title: 'Atelier-5G',
      category: 'wifi' as const,
      meta: 'WPA3 · Studio Network',
      plaintext: 'Moss-Timber-78',
      cipher: '3d90·6e12·c4a8·19b3',
      pos: 'top-8 right-5',
      depth: 0.9,
    },
  ];

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex min-h-[450px] sm:min-h-[500px] w-full items-center justify-center overflow-hidden rounded-3xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] px-6 py-12"
    >
      {/* Subtle architectural concentric vault geometry */}
      <svg
        viewBox="0 0 600 480"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-60 dark:opacity-45"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="lok-vault-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#B8C9B7" stopOpacity="0.28" />
            <stop offset="65%" stopColor="#C9C4E8" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#B8C9B7" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="300" cy="240" r="200" fill="url(#lok-vault-glow)" />
        <circle
          cx="300"
          cy="240"
          r="195"
          fill="none"
          className="stroke-[#191919]/10 dark:stroke-[#F4F4F0]/10"
          strokeWidth="1"
        />
        <circle
          cx="300"
          cy="240"
          r="142"
          fill="none"
          className="stroke-[#191919]/12 dark:stroke-[#F4F4F0]/12"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="40"
          y1="240"
          x2="560"
          y2="240"
          className="stroke-[#191919]/6 dark:stroke-[#F4F4F0]/6"
          strokeWidth="1"
        />
        <line
          x1="300"
          y1="24"
          x2="300"
          y2="456"
          className="stroke-[#191919]/6 dark:stroke-[#F4F4F0]/6"
          strokeWidth="1"
        />
      </svg>

      {/* Floating Credential Cards */}
      {cards.map((card, idx) => (
        <motion.div
          key={card.title}
          animate={
            reduce
              ? undefined
              : {
                  x: tilt.x * card.depth,
                  y: tilt.y * card.depth + (idx % 2 === 0 ? -3 : 3),
                }
          }
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          className={`hidden sm:flex absolute ${card.pos} z-10 w-56 items-center gap-3 rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#101110] px-3.5 py-2.5 shadow-sm`}
        >
          <ServiceMonogramBadge title={card.title} category={card.category} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[#191919] dark:text-[#F4F4F0] truncate">
              {card.title}
            </div>
            <div className="font-mono text-[11px] text-[#777B72] dark:text-[#A4AAA1] truncate">
              {locked ? card.cipher : card.plaintext}
            </div>
          </div>
        </motion.div>
      ))}

      {/* Central Interactive Vault Mechanism */}
      <motion.div
        animate={reduce ? undefined : { x: tilt.x * -0.5, y: tilt.y * -0.5 }}
        transition={{ type: 'spring', stiffness: 140, damping: 20 }}
        className="relative z-20 -mt-4 flex flex-col items-center text-center"
      >
        <div className="rounded-full border border-[#191919]/10 dark:border-[#F4F4F0]/12 bg-[#F5F3E9]/90 dark:bg-[#101110]/90 p-5 shadow-md">
          <VaultLockMechanism locked={locked} size={136} />
        </div>

        <div className="mt-5 flex flex-col items-center gap-2">
          <div className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#777B72] dark:text-[#A4AAA1]">
            {locked ? 'AES-256-GCM · Sealed' : 'In-Memory Session · Readable'}
          </div>
          <button
            type="button"
            onClick={() => setLocked((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] px-4 py-2 text-xs font-medium text-[#191919] dark:text-[#F4F4F0] hover:border-[#191919]/40 dark:hover:border-[#B8C9B7]/60 transition-colors cursor-pointer"
          >
            {locked ? (
              <>
                <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simulate Unlock Sequence</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lock Vault Mechanism</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
