import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import { smartSearchVault } from '../../lib/search/smartSearch';
import { useEscapeLayer } from '../../hooks/useKeyboardShortcuts';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ServiceIcon } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

interface UniversalSearchProps {
  open: boolean;
  onClose: () => void;
  items: VaultItem[];
  onSelectItem: (item: VaultItem) => void;
}

export const UniversalSearch: React.FC<UniversalSearchProps> = ({
  open,
  onClose,
  items,
  onSelectItem,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduce = useReducedMotion();

  useEscapeLayer('universal-search-overlay', open, 75, onClose);

  const matches = useMemo(() => smartSearchVault(items, query).slice(0, 10), [items, query]);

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
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Universal Vault Search"
          initial={reduce ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onKeyDown={handleKeyDown}
          className="fixed inset-0 z-50 flex flex-col bg-[#DEE3FF] dark:bg-[#131620] text-[#171D30] dark:text-[#F4F4F5]"
        >
          {/* Top Bar */}
          <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5 lg:px-8">
            <LokBrandLogo size="sm" />
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
            >
              <span>Close</span>
              <span className="font-mono text-[11px]">Esc</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </header>

          {/* Centered Open Editorial Search */}
          <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 pb-20">
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                  SEARCH YOUR VAULT
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.95] text-[#171D30] dark:text-[#F4F4F5]">
                  Find anything.
                </h1>
              </div>

              {/* Large underline input */}
              <div className="flex items-center gap-3 border-b-2 border-[#171D30]/40 dark:border-white/30 pb-3 focus-within:border-[#304DA8] dark:focus-within:border-[#8FA6FF]">
                <Search className="h-5 w-5 text-[#5E657A] dark:text-[#A1A1AA] shrink-0" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="github, wifi, bank, api key..."
                  aria-label="Search decrypted vault locally"
                  className="w-full bg-transparent font-serif text-2xl sm:text-3xl text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/55 dark:placeholder:text-[#A1A1AA]/65 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search query"
                    className="text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">
                {matches.length} {matches.length === 1 ? 'result' : 'results'}
              </div>

              {/* Results list */}
              <div className="max-h-[42vh] overflow-y-auto divide-y divide-[#171D30]/10 dark:divide-white/12" role="listbox">
                {matches.length === 0 ? (
                  <p className="py-6 text-sm text-[#5E657A] dark:text-[#A1A1AA]">
                    No decrypted credentials match “{query}”.
                  </p>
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
                        className={`flex w-full items-center justify-between gap-4 px-3 py-3.5 text-left transition-colors rounded-lg cursor-pointer ${
                          selected
                            ? 'bg-[#FFFFFF]/75 dark:bg-white/14'
                            : 'hover:bg-[#FFFFFF]/45 dark:hover:bg-white/8'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ServiceIcon
                            title={match.item.title}
                            category={match.item.category}
                            brandId={match.item.brandId}
                            websiteUrl={match.item.websiteUrl}
                            customLogoDataUrl={match.item.customLogoDataUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5] truncate">
                              {match.item.title}
                            </div>
                            <div className="text-xs text-[#5E657A] dark:text-[#A1A1AA] truncate">
                              {subtitle} · {CATEGORY_LABELS[match.item.category]}
                            </div>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] shrink-0">
                          <span>Open</span>
                          <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Keyboard hints */}
              <div className="flex items-center gap-5 pt-4 text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>Esc Close</span>
              </div>
            </div>
          </main>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
