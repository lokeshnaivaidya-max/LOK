import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SlidersHorizontal } from 'lucide-react';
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
          className="fixed bottom-3 right-3 left-3 sm:bottom-4 sm:right-4 sm:left-auto z-40 sm:w-[392px] rounded-xl border border-[#171D30]/14 dark:border-white/15 bg-[#FFFFFF] dark:bg-[#121214] px-3.5 py-2.5 sm:px-4 sm:py-3 text-[#171D30] dark:text-[#F4F4F5] shadow-[0_14px_38px_rgba(24,33,59,0.1)]"
        >
          <p className="text-[11.5px] sm:text-xs leading-snug text-[#5E657A] dark:text-[#A1A1AA]">
            <span className="font-medium text-[#171D30] dark:text-[#F4F4F5]">Private storage.</span> Essential sign-in
            state only, plus optional UI preferences and opt-in public-page analytics. Zero marketing trackers.
          </p>

          <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-[#171D30]/8 dark:border-white/10">
            <button
              type="button"
              onClick={onOpenPreferences}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Manage preferences</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRejectOptional}
                className="rounded-md border border-[#171D30]/15 dark:border-white/16 px-2 py-1 text-[11px] font-medium text-[#171D30] dark:text-[#F4F4F5] hover:bg-[#F6F7FA] dark:hover:bg-white/8 transition-colors whitespace-nowrap cursor-pointer"
              >
                Reject optional
              </button>
              <button
                type="button"
                onClick={onAcceptAll}
                className="rounded-md bg-[#18213B] dark:bg-[#F4F4F5] px-2.5 py-1 text-[11px] font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors whitespace-nowrap cursor-pointer"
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
