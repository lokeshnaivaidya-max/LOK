import React, { useState } from 'react';
import {
  Clock,
  Code2,
  CreditCard,
  FileText,
  FolderPlus,
  Gamepad2,
  GraduationCap,
  KeyRound,
  Landmark,
  Layers,
  LayoutGrid,
  Lock,
  Mail,
  Plus,
  Settings,
  Share2,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Wifi,
} from 'lucide-react';
import type { BuiltInCategory, CustomCollection, SidebarSection } from '../../types/vault';

export const CATEGORY_LABELS: Record<BuiltInCategory, string> = {
  email: 'Email Accounts',
  social: 'Social Media',
  developer: 'Developer Accounts',
  banking: 'Banking',
  cards: 'Cards',
  wifi: 'Wi-Fi Passwords',
  api_keys: 'API Keys',
  college: 'College Accounts',
  gaming: 'Gaming Accounts',
  notes: 'Secure Notes',
  personal: 'Personal Information',
};

const CATEGORY_ITEMS: Array<{ id: BuiltInCategory; label: string; icon: React.ReactNode }> = [
  { id: 'email', label: 'Email Accounts', icon: <Mail className="h-4 w-4" /> },
  { id: 'social', label: 'Social Media', icon: <Share2 className="h-4 w-4" /> },
  { id: 'developer', label: 'Developer Accounts', icon: <Code2 className="h-4 w-4" /> },
  { id: 'banking', label: 'Banking', icon: <Landmark className="h-4 w-4" /> },
  { id: 'cards', label: 'Cards', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'wifi', label: 'Wi-Fi Passwords', icon: <Wifi className="h-4 w-4" /> },
  { id: 'api_keys', label: 'API Keys', icon: <KeyRound className="h-4 w-4" /> },
  { id: 'college', label: 'College Accounts', icon: <GraduationCap className="h-4 w-4" /> },
  { id: 'gaming', label: 'Gaming Accounts', icon: <Gamepad2 className="h-4 w-4" /> },
  { id: 'notes', label: 'Secure Notes', icon: <FileText className="h-4 w-4" /> },
  { id: 'personal', label: 'Personal Information', icon: <UserCheck className="h-4 w-4" /> },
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
  isPreviewMode?: boolean;
}

export const VaultSidebar: React.FC<VaultSidebarProps> = ({
  activeSection,
  onSelectSection,
  collections,
  onCreateCollection,
  counts,
  onLockVault,
  onOpenSettings,
  isPreviewMode = false,
}) => {
  const [addingCollection, setAddingCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');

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
        ? 'bg-[#191919] text-[#F5F3E9] dark:bg-[#B8C9B7] dark:text-[#101110] font-medium'
        : 'text-[#191919]/80 dark:text-[#F4F4F0]/80 hover:bg-[#191919]/6 dark:hover:bg-[#F4F4F0]/6'
    }`;

  return (
    <aside
      aria-label="Vault navigation"
      className="flex h-full flex-col justify-between border-r border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#F5F3E9]/75 dark:bg-[#141614] px-3 py-3 overflow-y-auto"
    >
      <div className="space-y-5">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            className={navBtnClass(activeSection === 'overview')}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Overview</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('all')}
            className={navBtnClass(activeSection === 'all')}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">All Items</span>
            </span>
            <span className="font-mono text-[11px] opacity-65 tabular-nums">{counts.all}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('favorites')}
            className={navBtnClass(activeSection === 'favorites')}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Star className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Favorites</span>
            </span>
            <span className="font-mono text-[11px] opacity-65 tabular-nums">{counts.favorites}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('recent')}
            className={navBtnClass(activeSection === 'recent')}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Recently Added</span>
            </span>
            <span className="font-mono text-[11px] opacity-65 tabular-nums">{counts.recent}</span>
          </button>
        </div>

        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">
            Categories
          </p>
          <div className="space-y-0.5">
            {CATEGORY_ITEMS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectSection(cat.id)}
                className={navBtnClass(activeSection === cat.id)}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <span className="shrink-0 opacity-80" aria-hidden="true">
                    {cat.icon}
                  </span>
                  <span className="truncate">{cat.label}</span>
                </span>
                {counts.byCategory[cat.id] > 0 && (
                  <span className="font-mono text-[11px] opacity-65 tabular-nums">
                    {counts.byCategory[cat.id]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between px-2.5 pb-1.5">
            <p className="text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">
              Custom Collections
            </p>
            <button
              type="button"
              onClick={() => setAddingCollection((v) => !v)}
              aria-label="Create custom collection"
              className="rounded p-1 text-[#777B72] hover:bg-[#191919]/8 hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:bg-[#F4F4F0]/10 dark:hover:text-[#F4F4F0] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {addingCollection && (
            <form onSubmit={handleCreateSubmit} className="mb-2 px-1">
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="Collection name"
                  aria-label="Collection name"
                  className="w-full rounded-md border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] px-2 py-1 text-xs text-[#191919] dark:text-[#F4F4F0] focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]"
                  autoFocus
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#191919] dark:bg-[#B8C9B7] px-2 py-1 text-[11px] font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="space-y-0.5">
            {collections.map((col) => {
              const key: SidebarSection = `collection:${col.id}`;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onSelectSection(key)}
                  className={navBtnClass(activeSection === key)}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <FolderPlus className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
                    <span className="truncate">{col.name}</span>
                  </span>
                  <span className="font-mono text-[11px] opacity-65 tabular-nums">
                    {counts.byCollection[col.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">
            Tools
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectSection('generator')}
              className={navBtnClass(activeSection === 'generator')}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Password Generator</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('security')}
              className={navBtnClass(activeSection === 'security')}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Security Center</span>
              </span>
              {counts.weakOrReused > 0 && (
                <span className="font-mono text-[11px] opacity-75 tabular-nums">
                  {counts.weakOrReused}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectSection('trash')}
              className={navBtnClass(activeSection === 'trash')}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Trash</span>
              </span>
              {counts.trash > 0 && (
                <span className="font-mono text-[11px] opacity-65 tabular-nums">
                  {counts.trash}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 pt-3 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10 space-y-0.5">
        <button
          type="button"
          onClick={onOpenSettings}
          className={navBtnClass(activeSection === 'settings')}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Settings</span>
          </span>
        </button>
        <button
          type="button"
          onClick={onLockVault}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] text-[#191919]/80 dark:text-[#F4F4F0]/80 hover:bg-[#191919]/8 dark:hover:bg-[#F4F4F0]/8 transition-colors cursor-pointer"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{isPreviewMode ? 'Reset Preview' : 'Lock Vault'}</span>
        </button>
      </div>
    </aside>
  );
};
