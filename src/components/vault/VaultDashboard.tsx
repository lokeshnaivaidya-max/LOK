import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Menu,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type {
  BuiltInCategory,
  CustomCollection,
  SidebarSection,
  SyncStatus,
  UserPreferences,
  VaultConfigRecord,
  VaultItem,
} from '../../types/vault';
import { analyzeVaultSecurity } from '../../lib/security/passwordAnalysis';
import { smartSearchVault } from '../../lib/search/smartSearch';
import { LokBrandLogo } from '../branding/LokLogo';
import { CATEGORY_LABELS, VaultSidebar } from './VaultSidebar';
import { CredentialList, type ListSortMode } from './CredentialList';
import { CredentialDetail } from './CredentialDetail';
import { CredentialFormView } from './CredentialFormView';
import { PasswordGeneratorView } from './PasswordGeneratorView';
import { SecurityCenterView } from './SecurityCenterView';
import { SettingsView } from './SettingsPage';
import { UniversalSearch } from './UniversalSearch';

interface VaultDashboardProps {
  userId: string;
  config: VaultConfigRecord;
  items: VaultItem[];
  collections: CustomCollection[];
  preferences: UserPreferences;
  syncStatus: SyncStatus;
  userDisplay: {
    name: string;
    email?: string;
    providerLabel: string;
  };
  initialSection?: SidebarSection;
  onSaveItem: (item: VaultItem) => Promise<void> | void;
  onDeleteItemPermanently: (itemId: string) => Promise<void> | void;
  onCreateCollection: (name: string) => Promise<void> | void;
  onUpdatePreferences: (next: UserPreferences) => void;
  onRotateConfig: (nextConfig: VaultConfigRecord, nextVek: CryptoKey) => void;
  onImportItems: (
    importedItems: VaultItem[],
    importedCollections: CustomCollection[]
  ) => Promise<void>;
  onVaultDeleted: () => void;
  onSignOut: () => void;
  onLockVault: () => void;
  onRetrySync?: () => void;
}

export const VaultDashboard: React.FC<VaultDashboardProps> = ({
  userId,
  config,
  items,
  collections,
  preferences,
  syncStatus,
  userDisplay,
  initialSection = 'all',
  onSaveItem,
  onDeleteItemPermanently,
  onCreateCollection,
  onUpdatePreferences,
  onRotateConfig,
  onImportItems,
  onVaultDeleted,
  onSignOut,
  onLockVault,
  onRetrySync,
}) => {
  const [activeSection, setActiveSection] = useState<SidebarSection>(initialSection);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    const firstActive = items.find((i) => !i.trashedAt);
    return firstActive?.id ?? null;
  });
  const [listFilterQuery, setListFilterQuery] = useState('');
  const [sortMode, setSortMode] = useState<ListSortMode>('az');
  const [searchOpen, setSearchOpen] = useState(false);

  // Inline create / edit mode inside workspace main area (Screens 09 & 10)
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [prefilledPwd, setPrefilledPwd] = useState<string | undefined>(undefined);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setActiveSection(initialSection);
    setFormOpen(false);
  }, [initialSection]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+Shift+N, Cmd/Ctrl+Shift+L)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingItem(null);
        setPrefilledPwd(undefined);
        setFormOpen(true);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        onLockVault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onLockVault]);

  const securityReport = useMemo(() => analyzeVaultSecurity(items), [items]);

  const counts = useMemo(() => {
    const active = items.filter((i) => !i.trashedAt);
    const byCollection: Record<string, number> = {};
    for (const col of collections) {
      byCollection[col.id] = active.filter((i) => i.collectionId === col.id).length;
    }
    return {
      all: active.length,
      favorites: securityReport.favoriteCount,
      recent: Math.min(active.length, 10),
      trash: securityReport.trashedCount,
      weakOrReused: securityReport.weakItems.length + securityReport.reusedGroups.length,
      byCategory: securityReport.categoryCounts,
      byCollection,
    };
  }, [items, collections, securityReport]);

  const filteredItems = useMemo(() => {
    let base: VaultItem[] = [];
    if (activeSection === 'trash') {
      base = items.filter((i) => Boolean(i.trashedAt));
    } else {
      const active = items.filter((i) => !i.trashedAt);
      if (activeSection === 'all' || activeSection === 'overview') {
        base = active;
      } else if (activeSection === 'favorites') {
        base = active.filter((i) => i.favorite);
      } else if (activeSection === 'recent') {
        base = [...active]
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .slice(0, 12);
      } else if (activeSection.startsWith('collection:')) {
        const colId = activeSection.slice('collection:'.length);
        base = active.filter((i) => i.collectionId === colId);
      } else if (activeSection in CATEGORY_LABELS) {
        base = active.filter((i) => i.category === activeSection);
      } else {
        base = active;
      }
    }

    let queried = base;
    if (listFilterQuery.trim()) {
      if (activeSection === 'trash') {
        const q = listFilterQuery.toLowerCase();
        queried = base.filter((i) => i.title.toLowerCase().includes(q));
      } else {
        const baseIds = new Set(base.map((b) => b.id));
        queried = smartSearchVault(items, listFilterQuery)
          .map((m) => m.item)
          .filter((i) => baseIds.has(i.id));
      }
    }

    return [...queried].sort((a, b) => {
      if (sortMode === 'az') return a.title.localeCompare(b.title);
      if (sortMode === 'za') return b.title.localeCompare(a.title);
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
  }, [items, activeSection, listFilterQuery, sortMode]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? filteredItems[0] ?? null,
    [items, selectedItemId, filteredItems]
  );

  const sectionTitle = useMemo(() => {
    if (activeSection === 'all') return 'All items';
    if (activeSection === 'favorites') return 'Favorites';
    if (activeSection === 'recent') return 'Recently added';
    if (activeSection === 'trash') return 'Trash';
    if (activeSection.startsWith('collection:')) {
      const colId = activeSection.slice('collection:'.length);
      return collections.find((c) => c.id === colId)?.name ?? 'Collection';
    }
    if (activeSection in CATEGORY_LABELS) {
      return CATEGORY_LABELS[activeSection as BuiltInCategory];
    }
    return 'All items';
  }, [activeSection, collections]);

  const handleCopyField = async (value: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        showToast(`${label} copied`);
        window.setTimeout(() => {
          if (document.hasFocus() && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText('').catch(() => {});
          }
        }, preferences.clipboardClearSeconds * 1000);
      }
    } catch {
      showToast(`Unable to access clipboard for ${label}`);
    }
  };

  const handleDuplicate = async (item: VaultItem) => {
    const now = new Date().toISOString();
    const copy: VaultItem = {
      ...item,
      id: globalThis.crypto.randomUUID(),
      title: `${item.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
      revision: 1,
    };
    await onSaveItem(copy);
    setSelectedItemId(copy.id);
    showToast(`Duplicated "${item.title}"`);
  };

  const handleToggleFavorite = async (item: VaultItem) => {
    const updated: VaultItem = {
      ...item,
      favorite: !item.favorite,
      updatedAt: new Date().toISOString(),
    };
    await onSaveItem(updated);
  };

  const handleMoveToCollection = async (itemId: string, collectionId: string | null) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    await onSaveItem({
      ...target,
      collectionId,
      updatedAt: new Date().toISOString(),
    });
    showToast('Updated collection');
  };

  const handleMoveToTrash = async (itemId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    await onSaveItem({
      ...target,
      trashedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    showToast(`Moved "${target.title}" to trash`);
  };

  const handleRestore = async (itemId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    await onSaveItem({
      ...target,
      trashedAt: null,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Restored "${target.title}"`);
  };

  const handleOpenItem = (item: VaultItem) => {
    setFormOpen(false);
    setSelectedItemId(item.id);
    if (
      activeSection === 'generator' ||
      activeSection === 'security' ||
      activeSection === 'settings'
    ) {
      setActiveSection('all');
    }
    setMobileDetailOpen(true);
  };

  const defaultNewCategory: BuiltInCategory =
    activeSection in CATEGORY_LABELS ? (activeSection as BuiltInCategory) : 'email';

  const isToolView =
    activeSection === 'generator' ||
    activeSection === 'security' ||
    activeSection === 'settings';

  const avatarInitial = userDisplay.name.trim().charAt(0).toUpperCase() || 'L';

  return (
    <div className="flex h-full min-h-[600px] flex-col bg-[#F6F7FA] text-[#171D30]">
      {/* Top Workspace Bar (Matches Screen 08–13) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#171D30]/10 bg-[#F6F7FA] px-4 lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle vault navigation"
            className="rounded-lg p-1.5 text-[#171D30] hover:bg-[#171D30]/6 lg:hidden cursor-pointer"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <LokBrandLogo size="xs" surface="light" />
          <span className="hidden sm:inline-block h-4 w-px bg-[#171D30]/12" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              setFormOpen(false);
              setActiveSection('all');
            }}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#171D30] hover:text-[#304DA8] cursor-pointer"
          >
            <span>My vault</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#5E657A]" aria-hidden="true" />
          </button>
        </div>

        {/* Center search trigger (⌘K) */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search anything (Command or Control plus K)"
          className="flex flex-1 max-w-sm items-center justify-between gap-3 border-b border-[#171D30]/15 py-1.5 text-xs text-[#5E657A] hover:border-[#304DA8] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Search anything...</span>
          </span>
          <span className="hidden sm:inline font-mono text-[10px] text-[#5E657A] shrink-0">
            ⌘K
          </span>
        </button>

        {/* Right actions */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-[#5E657A]">
            {syncStatus === 'syncing' ? (
              <>
                <RefreshCw className="h-3 w-3 animate-spin text-[#304DA8]" />
                <span>Syncing</span>
              </>
            ) : syncStatus === 'error' || syncStatus === 'offline' ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="text-[#B94A48] hover:underline cursor-pointer"
              >
                Retry sync
              </button>
            ) : (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[#304DA8]" aria-hidden="true" />
                <span>Synced</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setPrefilledPwd(undefined);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18213B] px-3.5 py-1.5 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">New item</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormOpen(false);
              setActiveSection('settings');
            }}
            title={`${userDisplay.name} · ${userDisplay.providerLabel}`}
            aria-label="Account and settings"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#DEE3FF] font-medium text-xs text-[#304DA8] cursor-pointer"
          >
            {avatarInitial}
          </button>
        </div>
      </header>

      {/* Main Three-Panel Body */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Left Sidebar */}
        <div
          className={`${
            mobileNavOpen ? 'absolute inset-y-0 left-0 z-30 w-60 shadow-xl' : 'hidden'
          } lg:static lg:block lg:w-56 shrink-0 h-full`}
        >
          <VaultSidebar
            activeSection={activeSection}
            onSelectSection={(sec) => {
              setFormOpen(false);
              setActiveSection(sec);
              setMobileNavOpen(false);
              setMobileDetailOpen(false);
            }}
            collections={collections}
            onCreateCollection={onCreateCollection}
            counts={counts}
            onLockVault={onLockVault}
            onOpenSettings={() => {
              setFormOpen(false);
              setActiveSection('settings');
              setMobileNavOpen(false);
            }}
          />
        </div>

        {/* Workspace Area */}
        {formOpen ? (
          <main className="flex-1 min-w-0 h-full">
            <CredentialFormView
              initialItem={editingItem}
              prefilledPassword={prefilledPwd}
              defaultCategory={defaultNewCategory}
              collections={collections}
              breadcrumbSection={sectionTitle}
              onCancel={() => {
                setFormOpen(false);
                setEditingItem(null);
              }}
              onSave={async (saved) => {
                await onSaveItem(saved);
                setSelectedItemId(saved.id);
                setFormOpen(false);
                setEditingItem(null);
                showToast(editingItem ? `Updated "${saved.title}"` : `Saved "${saved.title}"`);
              }}
            />
          </main>
        ) : isToolView ? (
          <main className="flex-1 min-w-0 h-full">
            {activeSection === 'generator' && (
              <PasswordGeneratorView
                onCopySecret={handleCopyField}
                onSaveToVault={(pwd) => {
                  setEditingItem(null);
                  setPrefilledPwd(pwd);
                  setFormOpen(true);
                }}
              />
            )}
            {activeSection === 'security' && (
              <SecurityCenterView
                report={securityReport}
                autoLockMinutes={preferences.autoLockMinutes}
                revealDurationSeconds={preferences.revealDurationSeconds}
                onInspectItem={handleOpenItem}
                onOpenSettings={() => setActiveSection('settings')}
              />
            )}
            {activeSection === 'settings' && (
              <SettingsView
                userId={userId}
                userDisplay={userDisplay}
                config={config}
                items={items}
                collections={collections}
                preferences={preferences}
                onUpdatePreferences={onUpdatePreferences}
                onRotateConfig={onRotateConfig}
                onImportItems={onImportItems}
                onVaultDeleted={onVaultDeleted}
                onSignOut={onSignOut}
              />
            )}
          </main>
        ) : (
          <div className="flex flex-1 min-w-0 min-h-0">
            <div
              className={`${
                mobileDetailOpen ? 'hidden md:block' : 'block'
              } w-full md:w-72 lg:w-80 shrink-0 h-full`}
            >
              <CredentialList
                title={sectionTitle}
                items={filteredItems}
                selectedId={selectedItem?.id ?? null}
                searchQuery={listFilterQuery}
                sortMode={sortMode}
                onSortChange={setSortMode}
                onSearchChange={setListFilterQuery}
                onSelect={(it) => {
                  setSelectedItemId(it.id);
                  setMobileDetailOpen(true);
                }}
                onAddNew={() => {
                  setEditingItem(null);
                  setPrefilledPwd(undefined);
                  setFormOpen(true);
                }}
                isTrash={activeSection === 'trash'}
              />
            </div>

            <main
              className={`${
                mobileDetailOpen ? 'block' : 'hidden md:block'
              } flex-1 min-w-0 h-full`}
            >
              <CredentialDetail
                item={selectedItem}
                collections={collections}
                revealDurationSeconds={preferences.revealDurationSeconds}
                onEdit={(it) => {
                  setEditingItem(it);
                  setPrefilledPwd(undefined);
                  setFormOpen(true);
                }}
                onDuplicate={handleDuplicate}
                onToggleFavorite={handleToggleFavorite}
                onMoveToCollection={handleMoveToCollection}
                onMoveToTrash={handleMoveToTrash}
                onRestoreFromTrash={handleRestore}
                onPermanentDelete={async (id) => {
                  await onDeleteItemPermanently(id);
                  showToast('Credential permanently erased');
                }}
                onCopyField={handleCopyField}
                onBackMobile={() => setMobileDetailOpen(false)}
              />
            </main>
          </div>
        )}
      </div>

      {/* Screen 11 — Fullscreen Periwinkle Search */}
      <UniversalSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={items}
        onSelectItem={handleOpenItem}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-4 py-2.5 text-xs font-medium text-[#F6F7FA] shadow-md"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[#DEE3FF]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
