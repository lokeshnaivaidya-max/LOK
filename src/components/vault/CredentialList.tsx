import React from 'react';
import { ArrowDown, ArrowUp, Plus, Search, Star } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import { ServiceIcon } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

export type ListSortMode = 'az' | 'za' | 'recent';

interface CredentialListProps {
  title: string;
  items: VaultItem[];
  selectedId: string | null;
  searchQuery: string;
  sortMode: ListSortMode;
  onSortChange: (next: ListSortMode) => void;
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
  sortMode,
  onSortChange,
  onSearchChange,
  onSelect,
  onAddNew,
  isTrash = false,
}) => {
  const cycleSort = () => {
    if (sortMode === 'az') onSortChange('za');
    else if (sortMode === 'za') onSortChange('recent');
    else onSortChange('az');
  };

  const sortLabel =
    sortMode === 'az' ? 'Name A–Z' : sortMode === 'za' ? 'Name Z–A' : 'Recently updated';

  return (
    <section
      aria-label={`${title} list`}
      className="flex h-full flex-col border-r border-[#171D30]/10 dark:border-white/12 bg-[#FFFFFF] dark:bg-[#121214]"
    >
      <div className="px-4 pt-5 pb-3 space-y-3 border-b border-[#171D30]/8 dark:border-white/10">
        <div>
          <h2 className="font-serif text-[1.75rem] leading-none text-[#171D30] dark:text-[#F4F4F5] truncate">
            {title}
          </h2>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
            <span className="tabular-nums">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </span>
            <button
              type="button"
              onClick={cycleSort}
              className="inline-flex items-center gap-1 hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <span>{sortLabel}</span>
              {sortMode === 'za' ? (
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-[#171D30]/12 dark:border-white/14 pb-1.5 focus-within:border-[#304DA8] dark:focus-within:border-[#8FA6FF]">
          <Search className="h-3.5 w-3.5 text-[#5E657A] dark:text-[#A1A1AA] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter this view..."
            aria-label={`Filter ${title}`}
            className="w-full bg-transparent text-xs text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/75 dark:placeholder:text-[#A1A1AA]/65 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <p className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">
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
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add item</span>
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
                className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition-colors cursor-pointer ${
                  selected ? 'bg-[#DEE3FF]/75 dark:bg-[#1A2033]' : 'hover:bg-[#F6F7FA] dark:hover:bg-white/8'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ServiceIcon
                    title={item.title}
                    category={item.category}
                    brandId={item.brandId}
                    websiteUrl={item.websiteUrl}
                    customLogoDataUrl={item.customLogoDataUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#171D30] dark:text-[#F4F4F5] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA] truncate">{subtitle}</div>
                  </div>
                </div>
                {item.favorite && (
                  <Star
                    className="h-3 w-3 shrink-0 fill-[#E77A48] text-[#E77A48]"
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
