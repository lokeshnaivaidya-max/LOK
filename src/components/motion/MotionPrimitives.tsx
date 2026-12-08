import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const MaskedHeadline: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  const reduce = useReducedMotion();
  return (
    <span className="block overflow-hidden">
      <motion.span
        className={`block ${className}`}
        initial={reduce ? false : { y: '100%', opacity: 0.1 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{
          duration: 0.75,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        {children}
      </motion.span>
    </span>
  );
};

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = '',
  strength = 0.18,
  onClick,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (reduce || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setOffset({
      x: (e.clientX - cx) * strength,
      y: (e.clientY - cy) * strength,
    });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  return (
    <motion.button
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 320, damping: 24, mass: 0.4 }}
      whileTap={reduce ? undefined : { scale: 0.98 }}
      onClick={onClick}
      className={className}
      {...(rest as object)}
    >
      {children}
    </motion.button>
  );
};

export const VaultLockMechanism: React.FC<{
  locked: boolean;
  size?: number;
  className?: string;
}> = ({ locked, size = 120, className = '' }) => {
  const reduce = useReducedMotion();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Outer precision ring */}
      <motion.circle
        cx="80"
        cy="80"
        r="70"
        className="stroke-[#191919]/15 dark:stroke-[#F4F4F0]/15"
        strokeWidth="1.5"
        strokeDasharray="6 6"
        animate={reduce ? undefined : { rotate: locked ? 0 : 120 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: '80px 80px' }}
      />
      {/* Tumbler dial */}
      <motion.circle
        cx="80"
        cy="80"
        r="54"
        className="stroke-[#191919] dark:stroke-[#F4F4F0] fill-[#FDFCF8] dark:fill-[#191B19]"
        strokeWidth="2"
        animate={reduce ? undefined : { rotate: locked ? 0 : -45 }}
        transition={{ type: 'spring', stiffness: 180, damping: 20 }}
        style={{ transformOrigin: '80px 80px' }}
      />
      {/* Locking pins */}
      {[0, 90, 180, 270].map((angle) => (
        <motion.rect
          key={angle}
          x="78"
          y="19"
          width="4"
          height={locked ? '12' : '6'}
          rx="2"
          className={locked ? 'fill-[#191919] dark:fill-[#F4F4F0]' : 'fill-[#B8C9B7]'}
          style={{ transformOrigin: '80px 80px', transform: `rotate(${angle}deg)` }}
          animate={{ y: locked ? 19 : 14 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        />
      ))}
      {/* Core sage vault aperture */}
      <motion.circle
        cx="80"
        cy="80"
        r="28"
        className="stroke-[#191919] dark:stroke-[#101110]"
        strokeWidth="2"
        animate={{
          fill: locked ? '#B8C9B7' : '#C9C4E8',
          scale: locked ? 1 : 1.05,
        }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: '80px 80px' }}
      />
      {/* Keyhole */}
      <motion.g
        animate={reduce ? undefined : { rotate: locked ? 0 : 90 }}
        transition={{ type: 'spring', stiffness: 220, damping: 20 }}
        style={{ transformOrigin: '80px 80px' }}
      >
        <circle cx="80" cy="75" r="6" className="fill-[#191919] dark:fill-[#101110]" />
        <path d="M76.5 80L75 94H85L83.5 80Z" className="fill-[#191919] dark:fill-[#101110]" />
      </motion.g>
    </svg>
  );
};

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*';

export const RevealCipherText: React.FC<{
  value: string;
  revealed: boolean;
  className?: string;
}> = ({ value, revealed, className = '' }) => {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState<string>(value);

  useEffect(() => {
    if (!revealed) {
      setDisplay('•'.repeat(Math.min(Math.max(value.length, 8), 20)));
      return;
    }
    if (reduce) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const totalFrames = 10;
    const timer = window.setInterval(() => {
      frame += 1;
      const settled = Math.floor((frame / totalFrames) * value.length);
      const next = [...value]
        .map((ch, idx) => {
          if (idx < settled) return ch;
          return SCRAMBLE_GLYPHS[(idx * 7 + frame * 13) % SCRAMBLE_GLYPHS.length];
        })
        .join('');
      setDisplay(next);
      if (frame >= totalFrames) {
        window.clearInterval(timer);
        setDisplay(value);
      }
    }, 18);

    return () => window.clearInterval(timer);
  }, [value, revealed, reduce]);

  return <span className={`font-mono ${className}`}>{display}</span>;
};
