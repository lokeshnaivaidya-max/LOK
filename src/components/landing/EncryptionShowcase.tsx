import React, { useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Lock, LockOpen, RotateCcw } from 'lucide-react';
import {
  PUBLIC_SHOWCASE_BRANDS,
  PublicBrandMark,
  type PublicShowcaseBrandId,
} from '../branding/LokBrandMark';

interface SampleCredentialSpec {
  brandId: PublicShowcaseBrandId;
  accountName: string;
  categoryLabel: string;
  maskedUsername: string;
  maskedPassword: string;
}

const SAMPLE_CREDENTIALS: SampleCredentialSpec[] = [
  {
    brandId: 'github',
    accountName: 'GitHub',
    categoryLabel: 'Developer account',
    maskedUsername: 'al•••@studio.example',
    maskedPassword: '••••••••••••••',
  },
  {
    brandId: 'gmail',
    accountName: 'Gmail',
    categoryLabel: 'Personal email',
    maskedUsername: 'al•••@gmail.com',
    maskedPassword: '••••••••••••',
  },
  {
    brandId: 'sbi',
    accountName: 'State Bank of India',
    categoryLabel: 'Online banking',
    maskedUsername: 'al•••_personal',
    maskedPassword: '••••••••••••••',
  },
  {
    brandId: 'instagram',
    accountName: 'Instagram',
    categoryLabel: 'Social account',
    maskedUsername: '@al•••.studio',
    maskedPassword: '•••••••••••',
  },
  {
    brandId: 'microsoft',
    accountName: 'Microsoft',
    categoryLabel: 'Work account',
    maskedUsername: 'al•••@outlook.com',
    maskedPassword: '••••••••••••',
  },
];

const EASE_CALM = [0.16, 1, 0.3, 1] as const;

export const EncryptionShowcase: React.FC = () => {
  const reduce = useReducedMotion();
  const [selectedBrandId, setSelectedBrandId] = useState<PublicShowcaseBrandId>('github');
  const [isProtected, setIsProtected] = useState<boolean>(false);
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const hatchPatternId = rawId;
  const panelId = `sample-panel-${rawId}`;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const currentSample =
    SAMPLE_CREDENTIALS.find((s) => s.brandId === selectedBrandId) ?? SAMPLE_CREDENTIALS[0];

  const handleSelectSample = (brandId: PublicShowcaseBrandId) => {
    setSelectedBrandId(brandId);
    setIsProtected(false);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = SAMPLE_CREDENTIALS.length;
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;
    e.preventDefault();
    const nextSample = SAMPLE_CREDENTIALS[nextIndex];
    handleSelectSample(nextSample.brandId);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="w-full max-w-[520px] mx-auto lg:mx-0">
      {/* Sample service selector using authentic official brand marks */}
      <div
        role="tablist"
        aria-label="Choose a sample account"
        className="flex flex-wrap items-center gap-1.5 pb-4 border-b border-[#171D30]/12 dark:border-white/14"
      >
        {SAMPLE_CREDENTIALS.map((sample, index) => {
          const brand = PUBLIC_SHOWCASE_BRANDS[sample.brandId];
          if (!brand) return null;
          const active = sample.brandId === currentSample.brandId;
          return (
            <button
              key={sample.brandId}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`sample-tab-${rawId}-${sample.brandId}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={panelId}
              aria-label={
                sample.brandId === 'sbi' ? 'SBI — State Bank of India' : sample.accountName
              }
              tabIndex={active ? 0 : -1}
              onClick={() => handleSelectSample(sample.brandId)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#304DA8] dark:focus-visible:outline-[#8FA6FF] ${
                active
                  ? 'bg-[#FFFFFF] dark:bg-[#121214] text-[#171D30] dark:text-[#F4F4F5] font-medium shadow-[0_2px_10px_rgba(24,33,59,0.08)] ring-1 ring-[#171D30]/12 dark:ring-white/15'
                  : 'text-[#171D30]/70 dark:text-[#A1A1AA] hover:bg-[#FFFFFF]/60 dark:hover:bg-white/10 hover:text-[#171D30] dark:hover:text-[#F4F4F5]'
              }`}
            >
              <PublicBrandMark brandId={sample.brandId} size="sm" />
              <span className="hidden sm:inline">
                {sample.brandId === 'sbi' ? 'SBI' : sample.accountName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Illustrated Interactive Vault Protection Canvas */}
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`sample-tab-${rawId}-${currentSample.brandId}`}
        className="relative mt-5"
      >
        <div className="relative rounded-2xl border border-[#18213B]/18 dark:border-white/15 bg-[#F6F7FA]/94 dark:bg-[#0C0D10]/94 p-5 sm:p-6 shadow-[0_18px_40px_rgba(24,33,59,0.08)] overflow-hidden">
          {/* Upper interactive illustration stage (veil + conduit confined cleanly above bottom action bar) */}
          <div className="relative">
            <svg
              viewBox="0 0 440 190"
              fill="none"
              className="pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)]"
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id={`veil-${hatchPatternId}`}
                  width="10"
                  height="10"
                  patternTransform="rotate(32)"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="0" y1="0" x2="0" y2="10" stroke="#304DA8" strokeWidth="1" opacity="0.14" />
                </pattern>
              </defs>

              {/* Decorative ink corner ticks */}
              <path d="M12 14V24M7 19H17" stroke="#304DA8" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
              <path d="M424 162V172M419 167H429" stroke="#E77A48" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />

              {/* Sketch ink arc flowing from credential sheet right edge into illustrated vault lock */}
              <motion.path
                d="M 272 95 C 296 76, 316 80, 338 95"
                stroke={isProtected ? '#E77A48' : '#304DA8'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={isProtected ? 'none' : '4 5'}
                animate={{
                  pathLength: isProtected ? 1 : 0.75,
                  opacity: isProtected ? 0.9 : 0.45,
                }}
                transition={reduce ? { duration: 0 } : { duration: 0.7, ease: EASE_CALM }}
              />

              {/* Soft vellum veil fill layer across stage when sealed */}
              {isProtected && (
                <rect
                  x="0"
                  y="0"
                  width="440"
                  height="190"
                  rx="12"
                  fill={`url(#veil-${hatchPatternId})`}
                />
              )}
            </svg>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[1fr_132px] items-center gap-5">
              {/* Left: Tactile Sample Credential Sheet */}
            <motion.div
              animate={
                reduce
                  ? undefined
                  : {
                      scale: isProtected ? 0.96 : 1,
                      x: isProtected ? 10 : 0,
                    }
              }
              transition={{ duration: 0.55, ease: EASE_CALM }}
              onClick={() => setIsProtected((prev) => !prev)}
              className={`relative rounded-xl border-[1.5px] bg-[#FFFFFF] dark:bg-[#121214] p-4 sm:p-5 text-left transition-colors cursor-pointer ${
                isProtected
                  ? 'border-[#304DA8]/45 dark:border-[#8FA6FF]/45 shadow-[0_8px_22px_rgba(48,77,168,0.12)]'
                  : 'border-[#18213B]/80 dark:border-white/25 shadow-[4px_5px_0px_rgba(24,33,59,0.08)]'
              }`}
            >
              {/* Header: Recognizable Brand Mark + Account Name */}
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#171D30]/10 dark:border-white/12">
                <div className="flex items-center gap-3 min-w-0">
                  <PublicBrandMark brandId={currentSample.brandId} size="lg" />
                  <div className="min-w-0">
                    <div className="font-serif text-[1.35rem] leading-tight text-[#171D30] dark:text-[#F4F4F5] truncate">
                      {currentSample.accountName}
                    </div>
                    <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA] truncate">
                      {currentSample.categoryLabel}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsProtected((prev) => !prev);
                  }}
                  aria-label={
                    isProtected
                      ? `Unlock ${currentSample.accountName} sample credential preview`
                      : `Lock ${currentSample.accountName} sample credential inside vault`
                  }
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#304DA8] dark:focus-visible:outline-[#8FA6FF] ${
                    isProtected
                      ? 'border-[#304DA8]/30 bg-[#DEE3FF] dark:bg-[#131620] text-[#304DA8] dark:text-[#8FA6FF]'
                      : 'border-[#171D30]/15 dark:border-white/16 bg-[#F6F7FA] dark:bg-[#060606] text-[#5E657A] dark:text-[#A1A1AA]'
                  }`}
                >
                  {isProtected ? (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Credential rows (masked username & password + privacy veil transition) */}
              <div className="relative mt-3.5 space-y-3">
                <div className="flex items-baseline justify-between gap-3 border-b border-[#171D30]/10 dark:border-white/12 pb-2">
                  <span className="text-[11px] font-medium text-[#5E657A] dark:text-[#A1A1AA]">Account</span>
                  <motion.span
                    animate={{
                      opacity: isProtected ? 0.25 : 1,
                      filter: isProtected ? 'blur(4px)' : 'blur(0px)',
                    }}
                    transition={reduce ? { duration: 0 } : { duration: 0.45, ease: EASE_CALM }}
                    className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] truncate"
                  >
                    {currentSample.maskedUsername}
                  </motion.span>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[11px] font-medium text-[#5E657A] dark:text-[#A1A1AA]">Password</span>
                  <motion.span
                    animate={{
                      opacity: isProtected ? 0.2 : 1,
                      filter: isProtected ? 'blur(4px)' : 'blur(0px)',
                    }}
                    transition={reduce ? { duration: 0 } : { duration: 0.45, ease: EASE_CALM }}
                    className="text-xs tracking-[0.22em] text-[#171D30] dark:text-[#F4F4F5] select-none"
                  >
                    {currentSample.maskedPassword}
                  </motion.span>
                </div>

                {/* Animated Sketch Veil Overlay when sealed inside the vault */}
                <AnimatePresence>
                  {isProtected && (
                    <motion.div
                      initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      transition={{ duration: 0.42, ease: EASE_CALM }}
                      className="absolute -inset-1 rounded-lg bg-[#FFFFFF]/86 dark:bg-[#121214]/88 backdrop-blur-[2px] border border-[#304DA8]/22 flex items-center justify-center px-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF]">
                        <Lock className="h-3.5 w-3.5 text-[#E77A48]" aria-hidden="true" />
                        <span>Locked on your device</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            {/* Right: Illustrated Vault Clasp / Lockbook Sculpture */}
            <div className="flex flex-col items-center justify-center">
              <svg
                viewBox="0 0 130 140"
                fill="none"
                className="w-28 sm:w-32 h-auto"
                aria-hidden="true"
              >
                {/* Backing periwinkle vault folio */}
                <motion.path
                  d="M22 24 L98 20 L108 114 L30 120 Z"
                  fill="#DEE3FF"
                  stroke="#18213B"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  animate={reduce ? undefined : { scale: isProtected ? 1.02 : 0.98 }}
                  transition={{ duration: 0.5, ease: EASE_CALM }}
                  style={{ transformOrigin: '65px 70px' }}
                />

                {/* Vault cover flap */}
                <motion.path
                  d="M18 32 L92 26 L100 108 L26 114 Z"
                  fill="#FFFFFF"
                  stroke="#18213B"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />

                {/* Burnt-orange bookmark ribbon */}
                <path
                  d="M78 27 L88 26 L89 56 L83.5 51 L78 56 Z"
                  fill="#E77A48"
                  stroke="#18213B"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />

                {/* Vault padlock shackle — closes cleanly when protected */}
                <motion.path
                  d="M48 64 V53 C48 45 53.5 40 60 40 C66.5 40 72 45 72 53 V64"
                  stroke={isProtected ? '#304DA8' : '#18213B'}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  animate={
                    reduce
                      ? undefined
                      : {
                          y: isProtected ? 0 : -5,
                          rotate: isProtected ? 0 : -14,
                        }
                  }
                  transition={{ duration: 0.5, ease: EASE_CALM }}
                  style={{ transformOrigin: '72px 64px' }}
                />

                {/* Vault padlock body */}
                <motion.rect
                  x="40"
                  y="62"
                  width="40"
                  height="32"
                  rx="7"
                  fill={isProtected ? '#18213B' : '#FCE0CC'}
                  stroke="#18213B"
                  strokeWidth="2.2"
                  transition={{ duration: 0.45, ease: EASE_CALM }}
                />

                {/* Keyhole mark inside padlock */}
                <circle
                  cx="60"
                  cy="75"
                  r="4"
                  fill={isProtected ? '#E77A48' : '#18213B'}
                />
                <path
                  d="M60 78 V85"
                  stroke={isProtected ? '#E77A48' : '#18213B'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />

                {/* Animated protective halo curve */}
                <motion.path
                  d="M28 102 C46 112, 74 112, 92 98"
                  stroke="#E77A48"
                  strokeWidth="2"
                  strokeLinecap="round"
                  animate={{
                    pathLength: isProtected ? 1 : 0,
                    opacity: isProtected ? 1 : 0,
                  }}
                  transition={reduce ? { duration: 0 } : { duration: 0.65, ease: EASE_CALM }}
                />
              </svg>

              <span className="mt-1 text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]">
                {isProtected ? 'Protected in vault' : 'Ready to lock'}
              </span>
            </div>
          </div>
          </div>

          {/* Clear tactile toggle action */}
          <div className="relative z-10 mt-5 pt-4 border-t border-[#171D30]/10 dark:border-white/12 flex flex-wrap items-center justify-between gap-3">
            <span
              aria-live="polite"
              className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA]"
            >
              {isProtected
                ? 'Only your personal passphrase can unlock it.'
                : 'Sample account shown with fictional details.'}
            </span>

            <button
              type="button"
              onClick={() => setIsProtected((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                isProtected
                  ? 'border border-[#18213B]/20 dark:border-white/18 bg-[#FFFFFF] dark:bg-[#121214] text-[#171D30] dark:text-[#F4F4F5] hover:bg-[#DEE3FF]/50 dark:hover:bg-white/10'
                  : 'bg-[#18213B] dark:bg-[#F4F4F5] text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF]'
              }`}
            >
              {isProtected ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview again</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Protect inside vault</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
