import React from 'react';
import { motion } from 'motion/react';
import type { BuiltInCategory } from '../../types/vault';

interface MonogramProps {
  size?: number;
  className?: string;
  animated?: boolean;
  locked?: boolean;
}

export const LokMonogram: React.FC<MonogramProps> = ({
  size = 32,
  className = '',
  animated = false,
  locked = true,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="14"
        className="fill-[#FDFCF8] dark:fill-[#191B19] stroke-[#191919] dark:stroke-[#F4F4F0]"
        strokeWidth="3"
      />
      <path
        d="M21 18V44H43"
        className="stroke-[#191919] dark:stroke-[#F4F4F0]"
        strokeWidth="4.25"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <motion.g
        initial={false}
        animate={
          animated
            ? {
                rotate: locked ? 0 : 90,
                scale: locked ? 1 : 1.06,
              }
            : undefined
        }
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        style={{ transformOrigin: '38px 27px' }}
      >
        <circle
          cx="38"
          cy="27"
          r="7.8"
          className="fill-[#B8C9B7] stroke-[#191919] dark:stroke-[#101110]"
          strokeWidth="2.2"
        />
        <circle cx="38" cy="25.6" r="2.1" className="fill-[#191919] dark:fill-[#101110]" />
        <path
          d="M36.7 27.1L36.2 31.1H39.8L39.3 27.1Z"
          className="fill-[#191919] dark:fill-[#101110]"
        />
      </motion.g>
    </svg>
  );
};

interface WordmarkProps {
  className?: string;
  showCaption?: boolean;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  locked?: boolean;
}

export const LokWordmark: React.FC<WordmarkProps> = ({
  className = '',
  showCaption = false,
  size = 'md',
  animated = false,
  locked = true,
}) => {
  const heightClass = size === 'sm' ? 'h-6' : size === 'lg' ? 'h-10' : 'h-7';
  const textClass =
    size === 'sm'
      ? 'text-[1.4rem]'
      : size === 'lg'
        ? 'text-[2.2rem]'
        : 'text-[1.65rem]';
  const oSize = size === 'sm' ? 18 : size === 'lg' ? 28 : 21;

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <LokMonogram
        size={size === 'sm' ? 26 : size === 'lg' ? 38 : 30}
        animated={animated}
        locked={locked}
      />
      <span className="inline-flex flex-col leading-none">
        <span
          className={`inline-flex items-center font-serif tracking-[0.14em] text-[#191919] dark:text-[#F4F4F0] select-none ${heightClass} ${textClass}`}
        >
          <span>L</span>
          <motion.svg
            width={oSize}
            height={oSize}
            viewBox="0 0 32 32"
            fill="none"
            className="mx-[0.04em] -mt-[0.05em]"
            aria-hidden="true"
            animate={animated ? { rotate: locked ? 0 : 45 } : undefined}
            transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          >
            <circle
              cx="16"
              cy="16"
              r="12.5"
              className="stroke-[#191919] dark:stroke-[#F4F4F0]"
              strokeWidth="2.3"
            />
            <circle
              cx="16"
              cy="16"
              r="8.8"
              className="stroke-[#777B72] dark:stroke-[#B8C9B7]"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            <circle cx="16" cy="14.3" r="2.3" className="fill-[#191919] dark:fill-[#B8C9B7]" />
            <path
              d="M14.7 16.1L14.1 20.5H17.9L17.3 16.1Z"
              className="fill-[#191919] dark:fill-[#B8C9B7]"
            />
          </motion.svg>
          <span>K</span>
        </span>
        {showCaption && (
          <span className="mt-1 text-[10px] tracking-[0.16em] uppercase text-[#777B72] dark:text-[#A4AAA1]">
            Lock. Organize. Keep.
          </span>
        )}
      </span>
    </span>
  );
};

const CATEGORY_SWATCH: Record<BuiltInCategory, string> = {
  email: 'bg-[#E5EAE4] text-[#191919] dark:bg-[#232A23] dark:text-[#B8C9B7]',
  social: 'bg-[#EAE7F5] text-[#191919] dark:bg-[#262433] dark:text-[#C9C4E8]',
  developer: 'bg-[#E6E5DC] text-[#191919] dark:bg-[#232522] dark:text-[#F4F4F0]',
  banking: 'bg-[#E5EAE4] text-[#191919] dark:bg-[#232A23] dark:text-[#B8C9B7]',
  cards: 'bg-[#EAE7F5] text-[#191919] dark:bg-[#262433] dark:text-[#C9C4E8]',
  wifi: 'bg-[#E5EAE4] text-[#191919] dark:bg-[#232A23] dark:text-[#B8C9B7]',
  api_keys: 'bg-[#E6E5DC] text-[#191919] dark:bg-[#232522] dark:text-[#F4F4F0]',
  college: 'bg-[#EAE7F5] text-[#191919] dark:bg-[#262433] dark:text-[#C9C4E8]',
  gaming: 'bg-[#E6E5DC] text-[#191919] dark:bg-[#232522] dark:text-[#F4F4F0]',
  notes: 'bg-[#ECE9DC] text-[#191919] dark:bg-[#252623] dark:text-[#F4F4F0]',
  personal: 'bg-[#E5EAE4] text-[#191919] dark:bg-[#232A23] dark:text-[#B8C9B7]',
};

export const ServiceMonogramBadge: React.FC<{
  title: string;
  category: BuiltInCategory;
  size?: 'sm' | 'md' | 'lg';
}> = ({ title, category, size = 'md' }) => {
  const cleaned = title.trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : cleaned.slice(0, 2).toUpperCase() || 'LK';

  const dimensions =
    size === 'sm'
      ? 'h-8 w-8 text-xs rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 text-base rounded-xl'
        : 'h-9 w-9 text-xs rounded-lg';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-mono font-medium tracking-tight border border-[#191919]/10 dark:border-[#F4F4F0]/12 ${CATEGORY_SWATCH[category]} ${dimensions}`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
};
