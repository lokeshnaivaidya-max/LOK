import React, { useState } from 'react';
import {
  Clock,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Settings,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import type { BuiltInCategory, CustomCollection, SidebarSection } from '../../types/vault';

export const CATEGORY_LABELS: Record<BuiltInCategory, string> = {
  email: 'Email',
  social: 'Social',
  developer: 'Developer',
  banking: 'Banking',
  cards: 'Cards',
  wifi: 'Wi-Fi',
  api_keys: 'API keys',
  college: 'Education',
  gaming: 'Gaming',
  notes: 'Secure notes',
  personal: 'Personal',
};

const CORE_CATEGORIES: Array<{ id: BuiltInCategory; label: string; dotClass: string }> = [
  { id: 'personal', label: 'Personal', dotClass: 'bg-[#333333] dark:bg-[#DDDDDD]' },
  { id: 'developer', label: 'Developer', dotClass: 'bg-[#909090]' },
  { id: 'wifi', label: 'Wi-Fi', dotClass: 'bg-[#090909] dark:bg-[#A3A3A3]' },
  { id: 'notes', label: 'Secure notes', dotClass: 'bg-[#535353] dark:bg-[#BBBBBB]' },
  { id: 'api_keys', label: 'API keys', dotClass: 'bg-[#909090]' },
  { id: 'banking', label: 'Banking', dotClass: 'bg-[#333333] dark:bg-[#DDDDDD]' },
  { id: 'cards', label: 'Cards', dotClass: 'bg-[#090909] dark:bg-[#A3A3A3]' },
  { id: 'college', label: 'Education', dotClass: 'bg-[#333333] dark:bg-[#DDDDDD]' },
  { id: 'email', label: 'Email', dotClass: 'bg-[#535353] dark:bg-[#BBBBBB]' },
  { id: 'social', label: 'Social', dotClass: 'bg-[#909090]' },
  { id: 'gaming', label: 'Gaming', dotClass: 'bg-[#535353] dark:bg-[#BBBBBB]' },
];

interface VaultSidebarProps {
  activeSection: SidebarSection;
  onSelectSection: (section: SidebarSection) => void;
  collections: CustomCollection[];
  onCreateCollection: (name: string) => void;
  counts: {
    all: number;
    favorites: number;
    recent: number;
    trash: number;
    weakOrReused: number;
    byCategory: Record<BuiltInCategory, number>;
    byCollection: Record<string, number>;
  };
  onLockVault: () => void;
  onOpenSettings: () => void;
}

export const VaultSidebar: React.FC<VaultSidebarProps> = ({
  activeSection,
  onSelectSection,
  collections,
  onCreateCollection,
  counts,
  onLockVault,
  onOpenSettings,
}) => {
  const [addingCollection, setAddingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [showAllCats, setShowAllCats] = useState(false);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCollectionName.trim();
    if (!trimmed) return;
    onCreateCollection(trimmed);
    setNewCollectionName('');
    setAddingCollection(false);
  };

  const navBtnClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
      active
        ? 'bg-[#EAEAEA] dark:bg-[#171717] text-[#090909] dark:text-[#FFFFFF] font-medium'
        : 'text-[#090909]/80 dark:text-[#D4D4D4] hover:bg-[#090909]/5 dark:hover:bg-white/8'
    }`;

  const visibleCategories = CORE_CATEGORIES.filter(
    (c, idx) => showAllCats || idx < 5 || activeSection === c.id
  );

  return (
    <aside
      aria-label="Vault navigation"
      className="flex h-full flex-col justify-between border-r border-[#090909]/10 dark:border-white/12 bg-[#FFFFFF] dark:bg-[#050505] px-3 py-4 overflow-y-auto"
    >
      <div className="space-y-6">
        {/* WORKSPACE */}
        <div>
          <p className="px-2.5 pb-1.5 text-[10px] font-medium tracking-[0.14em] uppercase text-[#535353] dark:text-[#BBBBBB]">
            Workspace
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectSection('all')}
              className={navBtnClass(activeSection === 'all')}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Layers className="h-3.5 w-3.5 shrink-0 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                <span className="truncate">All items</span>
              </span>
              <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] tabular-nums">
                {counts.all}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('favorites')}
              className={navBtnClass(activeSection === 'favorites')}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Star className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
                <span className="truncate">Favorites</span>
              </span>
              {counts.favorites > 0 && (
                <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] tabular-nums">
                  {counts.favorites}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('recent')}
              className={navBtnClass(activeSection === 'recent')}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
                <span className="truncate">Recently added</span>
              </span>
            </button>
          </div>
        </div>

        {/* COLLECTIONS */}
        <div>
          <div className="flex items-center justify-between px-2.5 pb-1.5">
            <p className="text-[10px] font-medium tracking-[0.14em] uppercase text-[#535353] dark:text-[#BBBBBB]">
              Collections
            </p>
            <button
              type="button"
              onClick={() => setShowAllCats((v) => !v)}
              className="text-[10px] text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
            >
              {showAllCats ? 'Less' : 'All'}
            </button>
          </div>

          <div className="space-y-0.5">
            {collections.map((col, idx) => {
              const key: SidebarSection = `collection:${col.id}`;
              const dotClass =
                idx % 3 === 0
                  ? 'bg-[#333333] dark:bg-[#DDDDDD]'
                  : idx % 3 === 1
                    ? 'bg-[#909090]'
                    : 'bg-[#090909] dark:bg-[#A3A3A3]';
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onSelectSection(key)}
                  className={navBtnClass(activeSection === key)}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{col.name}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] tabular-nums">
                    {counts.byCollection[col.id] ?? 0}
                  </span>
                </button>
              );
            })}

            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectSection(cat.id)}
                className={navBtnClass(activeSection === cat.id)}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${cat.dotClass}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{cat.label}</span>
                </span>
                {counts.byCategory[cat.id] > 0 && (
                  <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] tabular-nums">
                    {counts.byCategory[cat.id]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tools & Actions */}
      <div className="mt-6 pt-3 border-t border-[#090909]/10 dark:border-white/12 space-y-0.5">
        <button
          type="button"
          onClick={() => onSelectSection('generator')}
          className={navBtnClass(activeSection === 'generator')}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
            <span className="truncate">Password generator</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('security')}
          className={navBtnClass(activeSection === 'security')}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
            <span className="truncate">Security center</span>
          </span>
          {counts.weakOrReused > 0 && (
            <span className="font-mono text-[11px] text-[#909090] tabular-nums">
              {counts.weakOrReused}
            </span>
          )}
        </button>

        {counts.trash > 0 || activeSection === 'trash' ? (
          <button
            type="button"
            onClick={() => onSelectSection('trash')}
            className={navBtnClass(activeSection === 'trash')}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Trash2 className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
              <span className="truncate">Trash</span>
            </span>
            <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] tabular-nums">
              {counts.trash}
            </span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onOpenSettings}
          className={navBtnClass(activeSection === 'settings')}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Settings className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
            <span className="truncate">Settings</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onLockVault}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[#090909]/80 dark:text-[#D4D4D4] hover:bg-[#090909]/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
          <span className="truncate">Lock vault</span>
        </button>

        {addingCollection ? (
          <form onSubmit={handleCreateSubmit} className="pt-2 px-1 space-y-1.5">
            <div className="flex items-center gap-1.5 border-b border-[#333333] dark:border-[#DDDDDD] pb-1">
              <KeyRound className="h-3 w-3 text-[#333333] dark:text-[#DDDDDD] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="Collection name"
                aria-label="Collection name"
                className="w-full bg-transparent text-xs text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/65 focus:outline-none"
                autoFocus
              />
            </div>
            <div className="flex items-center justify-end gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setAddingCollection(false);
                  setNewCollectionName('');
                }}
                className="text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingCollection(true)}
            className="w-full flex items-center gap-2 px-2.5 pt-2.5 pb-1 text-[12px] font-medium text-[#333333] dark:text-[#DDDDDD] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Create collection</span>
          </button>
        )}
      </div>
    </aside>
  );
};
