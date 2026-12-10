import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import type {
  CookieConsentSelection,
  CookieConsentState,
} from '../../lib/privacy/cookieConsent';
import { useEscapeLayer } from '../../hooks/useKeyboardShortcuts';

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

interface CookiePreferencesPanelProps {
  consent: CookieConsentState;
  onSave: (selection: CookieConsentSelection | boolean) => void;
  onNavigateCookies?: () => void;
  onClose?: () => void;
}

export const CookiePreferencesPanel: React.FC<CookiePreferencesPanelProps> = ({
  consent,
  onSave,
  onNavigateCookies,
  onClose,
}) => {
  const [functional, setFunctional] = useState(consent.categories.functional);
  const [analytics, setAnalytics] = useState(consent.categories.analytics);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    setFunctional(consent.categories.functional);
    setAnalytics(consent.categories.analytics);
  }, [consent]);

  const handleSave = (nextSelection: CookieConsentSelection) => {
    const nextFunctional = Boolean(nextSelection.functional);
    const nextAnalytics = Boolean(nextSelection.analytics);
    setFunctional(nextFunctional);
    setAnalytics(nextAnalytics);
    onSave({ functional: nextFunctional, analytics: nextAnalytics });
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12">
        {/* Strictly necessary */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">Strictly necessary</div>
            <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              Required for keeping you safely signed in, theme selection, and saving this privacy
              choice. Cannot be turned off without breaking sign-in.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[#304DA8] dark:text-[#8FA6FF]">Always active</span>
        </div>

        {/* Functional */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <label htmlFor="pref-functional-toggle" className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">
              Functional
            </label>
            <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              Optional local browser preference remembering non-sensitive interactive UI demo states.
              Never contains passwords, notes, or vault metadata.
            </p>
          </div>
          <input
            id="pref-functional-toggle"
            type="checkbox"
            checked={functional}
            onChange={(e) => setFunctional(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[#304DA8] cursor-pointer"
          />
        </div>

        {/* Analytics */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <label htmlFor="pref-analytics-toggle" className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">
              Analytics
            </label>
            <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              Optional Google Analytics (G-R8QMKMTLV4) on public informational pages only, loaded
              exclusively after opt-in. Never runs on sign-in, vault, onboarding, recovery, or
              settings pages, and never enables ad personalization.
            </p>
          </div>
          <input
            id="pref-analytics-toggle"
            type="checkbox"
            checked={analytics}
            onChange={(e) => setAnalytics(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[#304DA8] cursor-pointer"
          />
        </div>

        {/* Marketing */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">Marketing</div>
            <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              LOK runs zero advertising pixels, cross-site retargeting beacons, or marketing cookies.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">Not used</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs">
          {onNavigateCookies && (
            <button
              type="button"
              onClick={onNavigateCookies}
              className="text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
            >
              Read full Cookie Policy
            </button>
          )}
          {savedFeedback && (
            <span className="inline-flex items-center gap-1 text-[#304DA8] dark:text-[#8FA6FF]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preferences updated</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSave({ functional: false, analytics: false })}
            className="rounded-lg border border-[#171D30]/15 dark:border-white/16 px-3.5 py-2 text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] hover:bg-[#F6F7FA] dark:hover:bg-white/8 cursor-pointer"
          >
            Reject optional
          </button>
          <button
            type="button"
            onClick={() => {
              handleSave({ functional, analytics });
              if (onClose) window.setTimeout(onClose, 260);
            }}
            className="rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-4 py-2 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors cursor-pointer"
          >
            Save selection
          </button>
          <button
            type="button"
            onClick={() => {
              handleSave({ functional: true, analytics: true });
              if (onClose) window.setTimeout(onClose, 260);
            }}
            className="rounded-lg border border-[#304DA8] dark:border-[#8FA6FF] px-3.5 py-2 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:bg-[#DEE3FF]/40 dark:hover:bg-[#8FA6FF]/12 cursor-pointer"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  );
};

interface CookiePreferencesModalProps {
  open: boolean;
  consent: CookieConsentState;
  onClose: () => void;
  onSave: (selection: CookieConsentSelection | boolean) => void;
  onNavigateCookies: () => void;
}

export const CookiePreferencesModal: React.FC<CookiePreferencesModalProps> = ({
  open,
  consent,
  onClose,
  onSave,
  onNavigateCookies,
}) => {
  const reduce = useReducedMotion();

  useEscapeLayer('cookie-preferences-modal', open, 60, onClose);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-modal-title"
          initial={reduce ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18213B]/45 px-4 py-6"
          onClick={onClose}
        >
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[#171D30]/12 dark:border-white/14 bg-[#FFFFFF] dark:bg-[#121214] p-6 sm:p-8 text-[#171D30] dark:text-[#F4F4F5] shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 pb-4">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                  PRIVACY CONTROLS
                </p>
                <h2 id="cookie-modal-title" className="mt-1 font-serif text-3xl text-[#171D30] dark:text-[#F4F4F5]">
                  Cookie preferences.
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close cookie preferences"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5E657A] dark:text-[#A1A1AA] hover:bg-[#F6F7FA] dark:hover:bg-white/8 hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <CookiePreferencesPanel
              consent={consent}
              onSave={onSave}
              onClose={onClose}
              onNavigateCookies={() => {
                onClose();
                onNavigateCookies();
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
