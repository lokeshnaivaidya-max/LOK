import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTheme } from '../hooks/useTheme';

export interface ThemeToggleProps {
  monochrome?: boolean;
  checked?: boolean;
  onChange?: (isDark: boolean) => void;
  ariaLabel?: string;
  className?: string;
}

const SUN_RAYS = [
  'M12 2.4V4.5',
  'M12 19.5V21.6',
  'M2.4 12H4.5',
  'M19.5 12H21.6',
  'M5.2 5.2L6.7 6.7',
  'M17.3 17.3L18.8 18.8',
  'M18.8 5.2L17.3 6.7',
  'M6.7 17.3L5.2 18.8',
] as const;

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  monochrome = false,
  checked,
  onChange,
  ariaLabel,
  className = '',
}) => {
  const { resolvedTheme, setPreference } = useTheme();
  const reduceMotion = useReducedMotion();

  const isControlled = checked !== undefined;
  const isDark = isControlled ? checked : resolvedTheme === 'dark';

  const handleToggle = () => {
    const nextDark = !isDark;
    if (onChange) {
      onChange(nextDark);
    } else {
      setPreference(nextDark ? 'dark' : 'light');
    }
  };

  const label = ariaLabel ?? (isDark ? 'Switch to light theme' : 'Switch to black theme');
  const easeOut = [0.22, 1, 0.36, 1] as const;

  return (
    <motion.button
      type="button"
      role="switch"
      data-theme-switch=""
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={handleToggle}
      whileHover={reduceMotion ? undefined : { scale: 1.05 }}
      whileTap={reduceMotion ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.16, ease: easeOut }}
      className={`group relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${monochrome ? 'text-[#090909] transition-colors duration-200 hover:text-[#333333] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#333333] dark:text-[#FFFFFF] dark:hover:text-[#DDDDDD] dark:focus-visible:outline-[#DDDDDD]' : 'text-[#18213B] transition-colors duration-200 hover:text-[#304DA8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#304DA8] dark:text-[#F4F4F5] dark:hover:text-[#8FA6FF] dark:focus-visible:outline-[#8FA6FF]'} cursor-pointer before:absolute before:-inset-1.5 before:content-[''] ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.svg
            key="moon"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, rotate: -16, scale: 0.9 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, rotate: 14, scale: 0.9 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: easeOut }}
          >
            <motion.path
              d="M15.9 14.9A6.6 6.6 0 0 1 9.1 8.1c0-1.2.3-2.3.9-3.3A6.9 6.9 0 1 0 19.2 14c-1 .6-2.1.9-3.3.9Z"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduceMotion ? false : { pathLength: 0.35 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.26, ease: easeOut }}
            />
            <motion.path
              d="M10.4 13.8a4.4 4.4 0 0 0 3.7 2.1"
              stroke={monochrome ? 'currentColor' : '#E77A48'}
              strokeWidth="1.4"
              strokeLinecap="round"
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.24, delay: reduceMotion ? 0 : 0.05, ease: easeOut }}
            />
          </motion.svg>
        ) : (
          <motion.svg
            key="sun"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, rotate: 16, scale: 0.9 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, rotate: -14, scale: 0.9 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: easeOut }}
          >
            <motion.path
              d="M12.1 7.6a4.4 4.4 0 1 0 4.3 4.5 4.4 4.4 0 0 0-4.3-4.5Z"
              fill={monochrome ? 'currentColor' : '#FCE0CC'}
              fillOpacity={0.55}
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduceMotion ? false : { pathLength: 0.4 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.24, ease: easeOut }}
            />
            {SUN_RAYS.map((d, idx) => (
              <motion.path
                key={d}
                d={d}
                stroke={!monochrome && (idx === 0 || idx === 3) ? '#E77A48' : 'currentColor'}
                strokeWidth="1.55"
                strokeLinecap="round"
                initial={reduceMotion ? false : { pathLength: 0, opacity: 0.3 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.2,
                  delay: reduceMotion ? 0 : idx * 0.015,
                  ease: easeOut,
                }}
              />
            ))}
          </motion.svg>
        )}
      </AnimatePresence>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1 left-2 right-2 h-[1.5px] origin-left scale-x-0 rounded-full ${monochrome ? 'bg-current' : 'bg-[#E77A48]'} transition-transform duration-200 group-hover:scale-x-100`}
      />
    </motion.button>
  );
};
