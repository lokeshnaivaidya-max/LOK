import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, X } from 'lucide-react';
import type {
  CookieConsentSelection,
  CookieConsentState,
} from '../../lib/privacy/cookieConsent';
import { PUBLIC_ANALYTICS_AVAILABLE } from '../../lib/privacy/analytics';
import { useEscapeLayer } from '../../hooks/useKeyboardShortcuts';

export { CookieNoticeBanner } from './CookieNoticeBanner';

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
    const nextAnalytics = PUBLIC_ANALYTICS_AVAILABLE && nextSelection.analytics === true;
    setFunctional(nextFunctional);
    setAnalytics(nextAnalytics);
    onSave({ functional: nextFunctional, analytics: nextAnalytics });
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
        {/* Strictly necessary */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Strictly necessary</div>
            <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
              Required for keeping you safely signed in, theme selection, and saving this privacy
              choice. Cannot be turned off without breaking sign-in.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[#333333] dark:text-[#DDDDDD]">Always active</span>
        </div>

        {/* Functional */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <label htmlFor="pref-functional-toggle" className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
              Functional
            </label>
            <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
              Optional local browser preference remembering non-sensitive interactive UI demo states.
              Never contains passwords, notes, or vault metadata.
            </p>
          </div>
          <input
            id="pref-functional-toggle"
            type="checkbox"
            checked={functional}
            onChange={(e) => setFunctional(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[#333333] dark:accent-[#FFFFFF] cursor-pointer"
          />
        </div>

        {/* Analytics */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <label htmlFor="pref-analytics-toggle" className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
              Analytics
            </label>
            <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
              {PUBLIC_ANALYTICS_AVAILABLE ? 'Optional Google Analytics page counts on public pages only, sent through LOK’s server. No Google scripts, marketing cookies, sign-in or vault tracking.' : 'Public-page analytics is currently unavailable. No Google scripts or tracking cookies are loaded.'}
            </p>
          </div>
          <input
            id="pref-analytics-toggle"
            type="checkbox"
            checked={PUBLIC_ANALYTICS_AVAILABLE && analytics}
            disabled={!PUBLIC_ANALYTICS_AVAILABLE}
            onChange={(e) => setAnalytics(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[#333333] dark:accent-[#FFFFFF] cursor-pointer"
          />
        </div>

        {/* Marketing */}
        <div className="flex items-start justify-between gap-4 py-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Marketing</div>
            <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
              LOK runs zero advertising pixels, cross-site retargeting beacons, or marketing cookies.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB]">Not used</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs">
          {onNavigateCookies && (
            <button
              type="button"
              onClick={onNavigateCookies}
              className="text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
            >
              Read full Cookie Policy
            </button>
          )}
          {savedFeedback && (
            <span className="inline-flex items-center gap-1 text-[#333333] dark:text-[#DDDDDD]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preferences updated</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSave({ functional: false, analytics: false })}
            className="rounded-lg border border-[#090909]/15 dark:border-white/16 px-3.5 py-2 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
          >
            Reject optional
          </button>
          <button
            type="button"
            onClick={() => {
              handleSave({ functional, analytics });
              if (onClose) window.setTimeout(onClose, 260);
            }}
            className="rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer"
          >
            Save selection
          </button>
          <button
            type="button"
            onClick={() => {
              handleSave({ functional: true, analytics: true });
              if (onClose) window.setTimeout(onClose, 260);
            }}
            className="rounded-lg border border-[#333333] dark:border-[#DDDDDD] px-3.5 py-2 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:bg-[#EAEAEA]/40 dark:hover:bg-[#DDDDDD]/12 cursor-pointer"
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
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEscapeLayer('cookie-preferences-modal', open, 60, onClose);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => closeBtnRef.current?.focus());
    }
  }, [open]);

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090909]/45 px-4 py-6"
          onClick={onClose}
        >
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[#090909]/12 dark:border-white/14 bg-[#FFFFFF] dark:bg-[#121212] p-6 sm:p-8 text-[#090909] dark:text-[#FFFFFF] shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 pb-4">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                  PRIVACY CONTROLS
                </p>
                <h2 id="cookie-modal-title" className="mt-1 font-serif text-3xl text-[#090909] dark:text-[#FFFFFF]">
                  Cookie preferences.
                </h2>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close cookie preferences"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#535353] dark:text-[#BBBBBB] hover:bg-[#FFFFFF] dark:hover:bg-white/8 hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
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
