import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const MaskedHeadline: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
  animateOnMount?: boolean;
}> = ({ children, className = '', delay = 0, animateOnMount = false }) => {
  const reduce = useReducedMotion();
  return (
    <span className="block overflow-hidden">
      <motion.span
        className={`block ${className}`}
        initial={reduce || !animateOnMount ? false : { y: '100%', opacity: 0.1 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{
          duration: 0.72,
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
  strength = 0.14,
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
      whileTap={reduce ? undefined : { scale: 0.985 }}
      onClick={onClick}
      className={className}
      {...(rest as object)}
    >
      {children}
    </motion.button>
  );
};

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*';

export const RevealCipherText: React.FC<{
  value: string;
  revealed: boolean;
  className?: string;
}> = ({ value, revealed, className = '' }) => {
  const reduce = useReducedMotion();
  const masked = '•'.repeat(Math.min(Math.max(value.length, 8), 20));
  const [display, setDisplay] = useState<string>(masked);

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

  return <span className={`font-mono ${className}`}>{revealed ? display : masked}</span>;
};
