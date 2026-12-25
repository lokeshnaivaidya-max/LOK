import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SlidersHorizontal } from 'lucide-react';
import { PUBLIC_ANALYTICS_AVAILABLE } from '../../lib/privacy/analytics';
import type { CookieConsentState } from '../../lib/privacy/cookieConsent';

interface CookieNoticeBannerProps {
  consent: CookieConsentState;
  onAcceptAll: () => void;
  onRejectOptional: () => void;
  onOpenPreferences: () => void;
}

export const CookieNoticeBanner: React.FC<CookieNoticeBannerProps> = ({
  consent,
  onAcceptAll,
  onRejectOptional,
  onOpenPreferences,
}) => {
  const reduce = useReducedMotion();

  return (
    <AnimatePresence>
      {!consent.decided && (
        <motion.aside
          aria-label="Privacy and cookie preferences"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-3 right-3 left-3 sm:bottom-4 sm:right-4 sm:left-auto z-40 sm:w-[392px] rounded-xl border border-[#090909]/14 dark:border-white/15 bg-[#FFFFFF] dark:bg-[#121212] px-3.5 py-2.5 sm:px-4 sm:py-3 text-[#090909] dark:text-[#FFFFFF] shadow-[0_14px_38px_rgba(24,33,59,0.1)]"
        >
          <p className="text-[11.5px] sm:text-xs leading-snug text-[#535353] dark:text-[#BBBBBB]">
            <span className="font-medium text-[#090909] dark:text-[#FFFFFF]">Private storage.</span> Essential sign-in
            state, optional UI preferences{PUBLIC_ANALYTICS_AVAILABLE ? ' and optional Google Analytics public-page counts' : ''}. No vault or marketing tracking.
          </p>

          <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-[#090909]/8 dark:border-white/10">
            <button
              type="button"
              onClick={onOpenPreferences}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Manage preferences</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRejectOptional}
                className="rounded-md border border-[#090909]/15 dark:border-white/16 px-2 py-1 text-[11px] font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 transition-colors whitespace-nowrap cursor-pointer"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={onAcceptAll}
                className="rounded-md bg-[#090909] dark:bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors whitespace-nowrap cursor-pointer"
              >
                Accept all
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
