import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import {
  SHORTCUT_DEFINITIONS,
  formatShortcutKeys,
  type ShortcutScope,
} from '../../lib/keyboard/shortcuts';
import { useEscapeLayer, useShortcutPlatform } from '../../hooks/useKeyboardShortcuts';

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

const SCOPE_SECTIONS: Array<{ scope: ShortcutScope; heading: string }> = [
  { scope: 'vault', heading: 'Vault workspace (when unlocked)' },
  { scope: 'form', heading: 'Credential editor & forms' },
  { scope: 'global', heading: 'Global & navigation' },
  { scope: 'browser', heading: 'Preserved browser shortcuts' },
];

export const KeyboardShortcutsDialog: React.FC<KeyboardShortcutsDialogProps> = ({
  open,
  onClose,
}) => {
  const platform = useShortcutPlatform();
  const reduce = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEscapeLayer('keyboard-shortcuts-dialog', open, 90, onClose);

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
          aria-labelledby="keyboard-shortcuts-title"
          initial={reduce ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090909]/45 px-4 py-6"
        >
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-[#090909]/12 dark:border-white/14 bg-[#FFFFFF] dark:bg-[#121212] p-6 sm:p-8 text-[#090909] dark:text-[#FFFFFF] shadow-xl max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#090909]/10 dark:border-white/12">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                  KEYBOARD REFERENCE ·{' '}
                  {platform === 'mac' ? 'MACOS' : platform === 'linux' ? 'LINUX' : 'WINDOWS'}
                </p>
                <h2
                  id="keyboard-shortcuts-title"
                  className="mt-1 font-serif text-3xl text-[#090909] dark:text-[#FFFFFF]"
                >
                  Keyboard shortcuts.
                </h2>
                <p className="mt-1 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Shortcuts respect text input fields, preserve browser reload controls, and require an unlocked vault for private actions.
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close keyboard shortcuts"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#535353] dark:text-[#BBBBBB] hover:bg-[#FFFFFF] dark:hover:bg-white/8 hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {SCOPE_SECTIONS.map((section) => {
                const entries = SHORTCUT_DEFINITIONS.filter((d) => d.scope === section.scope);
                return (
                  <section key={section.scope} className="space-y-2">
                    <h3 className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#535353] dark:text-[#BBBBBB]">
                      {section.heading}
                    </h3>
                    <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
                      {entries.map((item) => {
                        const keys = formatShortcutKeys(item.id, platform);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-4 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">
                                {item.description}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {keys.map((part, idx) => (
                                <React.Fragment key={`${item.id}-${part}-${idx}`}>
                                  {idx > 0 && (
                                    <span className="text-[10px] text-[#535353] dark:text-[#BBBBBB]">
                                      +
                                    </span>
                                  )}
                                  <kbd className="inline-flex min-w-[1.5rem] items-center justify-center rounded border border-[#090909]/16 dark:border-white/18 bg-[#FFFFFF] dark:bg-[#050505] px-1.5 py-0.5 font-mono text-[11px] text-[#090909] dark:text-[#FFFFFF]">
                                    {part}
                                  </kbd>
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              <section className="space-y-2">
                <h3 className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#535353] dark:text-[#BBBBBB]">
                  Search &amp; suggestions
                </h3>
                <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
                  <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
                    <span className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                      Move through search or brand matches
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <kbd className="rounded border border-[#090909]/16 dark:border-white/18 bg-[#FFFFFF] dark:bg-[#050505] px-1.5 py-0.5 font-mono text-[11px]">
                        ↑
                      </kbd>
                      <kbd className="rounded border border-[#090909]/16 dark:border-white/18 bg-[#FFFFFF] dark:bg-[#050505] px-1.5 py-0.5 font-mono text-[11px]">
                        ↓
                      </kbd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5 text-xs">
                    <span className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                      Select highlighted item
                    </span>
                    <kbd className="rounded border border-[#090909]/16 dark:border-white/18 bg-[#FFFFFF] dark:bg-[#050505] px-1.5 py-0.5 font-mono text-[11px]">
                      Enter
                    </kbd>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
