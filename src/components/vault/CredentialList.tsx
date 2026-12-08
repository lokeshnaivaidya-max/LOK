import React from 'react';
import { Plus, Search, Star } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import { ServiceMonogramBadge } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

interface CredentialListProps {
  title: string;
  items: VaultItem[];
  selectedId: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelect: (item: VaultItem) => void;
  onAddNew: () => void;
  isTrash?: boolean;
}

export const CredentialList: React.FC<CredentialListProps> = ({
  title,
  items,
  selectedId,
  searchQuery,
  onSearchChange,
  onSelect,
  onAddNew,
  isTrash = false,
}) => {
  return (
    <section
      aria-label={`${title} list`}
      className="flex h-full flex-col border-r border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19]"
    >
      <div className="border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-[#191919] dark:text-[#F4F4F0] truncate">
            {title}
          </h2>
          <span className="font-mono text-[11px] text-[#777B72] dark:text-[#A4AAA1] tabular-nums">
            {items.length}
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777B72] dark:text-[#A4AAA1]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter this list..."
            aria-label={`Filter ${title}`}
            className="w-full rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#F5F3E9]/70 dark:bg-[#101110]/70 py-1.5 pl-8 pr-3 text-xs text-[#191919] dark:text-[#F4F4F0] placeholder:text-[#777B72] dark:placeholder:text-[#A4AAA1] focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
              {isTrash
                ? 'Trash is empty.'
                : searchQuery
                  ? `No items match "${searchQuery}".`
                  : 'No credentials in this view yet.'}
            </p>
            {!isTrash && !searchQuery && (
              <button
                type="button"
                onClick={onAddNew}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#191919]/15 dark:border-[#F4F4F0]/15 px-3 py-1.5 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Item</span>
              </button>
            )}
          </div>
        ) : (
          items.map((item) => {
            const selected = item.id === selectedId;
            const subtitle =
              item.email ||
              item.username ||
              item.wifiSsid ||
              item.bankName ||
              item.institution ||
              CATEGORY_LABELS[item.category];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#191919] text-[#F5F3E9] dark:bg-[#B8C9B7] dark:text-[#101110]'
                    : 'hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ServiceMonogramBadge
                    title={item.title}
                    category={item.category}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium truncate">{item.title}</div>
                    <div
                      className={`text-[11px] truncate ${
                        selected
                          ? 'text-[#F5F3E9]/70 dark:text-[#101110]/70'
                          : 'text-[#777B72] dark:text-[#A4AAA1]'
                      }`}
                    >
                      {subtitle}
                    </div>
                  </div>
                </div>
                {item.favorite && (
                  <Star
                    className={`h-3.5 w-3.5 shrink-0 ${
                      selected
                        ? 'fill-[#B8C9B7] text-[#B8C9B7] dark:fill-[#101110] dark:text-[#101110]'
                        : 'fill-[#191919] text-[#191919] dark:fill-[#B8C9B7] dark:text-[#B8C9B7]'
                    }`}
                    aria-label="Favorited"
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
