import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import { smartSearchVault } from '../../lib/search/smartSearch';
import { ServiceMonogramBadge } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: VaultItem[];
  onSelectItem: (item: VaultItem) => void;
}

const EXAMPLE_QUERIES = [
  'Show my Instagram password',
  'Find my GitHub credentials',
  'Show my college email',
  'Find Wi-Fi passwords',
  'Show developer API keys',
  'Find banking credentials',
  'Show recently added passwords',
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  items,
  onSelectItem,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduce = useReducedMotion();

  const matches = useMemo(() => smartSearchVault(items, query).slice(0, 12), [items, query]);

  useEffect(() => {
    if (open) {
      setSelectedIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (matches.length ? (prev + 1) % matches.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        matches.length ? (prev - 1 + matches.length) % matches.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && matches[selectedIndex]) {
      e.preventDefault();
      onSelectItem(matches[selectedIndex].item);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Smart Vault Search"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#101110]/45 backdrop-blur-xs"
          />

          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onKeyDown={handleKeyDown}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[#777B72] dark:text-[#A4AAA1]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search locally — e.g. 'Find my GitHub credentials' or 'Wi-Fi'"
                aria-label="Search vault locally"
                className="w-full bg-transparent text-sm text-[#191919] dark:text-[#F4F4F0] placeholder:text-[#777B72] dark:placeholder:text-[#A4AAA1] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search query"
                  className="rounded p-1 text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-[#191919]/12 dark:border-[#F4F4F0]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#777B72] dark:text-[#A4AAA1] cursor-pointer"
              >
                ESC
              </button>
            </div>

            {!query && (
              <div className="border-b border-[#191919]/8 dark:border-[#F4F4F0]/8 px-4 py-2.5 bg-[#F5F3E9]/50 dark:bg-[#101110]/40">
                <p className="text-[11px] text-[#777B72] dark:text-[#A4AAA1] mb-1.5">
                  Try natural local queries (executed strictly in memory, never sent to a server):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_QUERIES.slice(0, 4).map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setQuery(ex)}
                      className="rounded-md border border-[#191919]/10 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] px-2 py-1 text-[11px] text-[#191919] dark:text-[#F4F4F0] hover:border-[#191919]/30 dark:hover:border-[#B8C9B7]/40 transition-colors cursor-pointer"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="max-h-[340px] overflow-y-auto p-2" role="listbox" aria-label="Search results">
              {matches.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#777B72] dark:text-[#A4AAA1]">
                  No decrypted credentials match “{query}”.
                </div>
              ) : (
                matches.map((match, idx) => {
                  const selected = idx === selectedIndex;
                  const subtitle =
                    match.item.email ||
                    match.item.username ||
                    match.item.wifiSsid ||
                    CATEGORY_LABELS[match.item.category];
                  return (
                    <button
                      key={match.item.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        onSelectItem(match.item);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#191919] text-[#F5F3E9] dark:bg-[#B8C9B7] dark:text-[#101110]'
                          : 'text-[#191919] dark:text-[#F4F4F0] hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ServiceMonogramBadge
                          title={match.item.title}
                          category={match.item.category}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{match.item.title}</div>
                          <div
                            className={`text-xs truncate ${
                              selected
                                ? 'text-[#F5F3E9]/75 dark:text-[#101110]/75'
                                : 'text-[#777B72] dark:text-[#A4AAA1]'
                            }`}
                          >
                            {subtitle} · {CATEGORY_LABELS[match.item.category]}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] opacity-75 shrink-0">
                        {selected ? (
                          <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#191919]/10 dark:border-[#F4F4F0]/10 px-4 py-2 text-[11px] text-[#777B72] dark:text-[#A4AAA1]">
              <span>Local search only · Passwords stay masked until revealed</span>
              <span className="font-mono">↑↓ navigate · ↵ open</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
