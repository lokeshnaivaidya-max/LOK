import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  LockOpen,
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
  VaultItem,
} from '../../types/vault';
import { analyzeVaultSecurity } from '../../lib/security/passwordAnalysis';
import { smartSearchVault } from '../../lib/search/smartSearch';
import { LokWordmark } from '../branding/LokLogo';
import { ThemeSwitcher } from '../../hooks/useTheme';
import { CATEGORY_LABELS, VaultSidebar } from './VaultSidebar';
import { VaultOverview } from './VaultOverview';
import { CredentialList } from './CredentialList';
import { CredentialDetail } from './CredentialDetail';
import { CredentialModal } from './CredentialModal';
import { PasswordGeneratorView } from './PasswordGeneratorView';
import { SecurityCenterView } from './SecurityCenterView';
import { CommandPalette } from './CommandPalette';

interface VaultDashboardProps {
  items: VaultItem[];
  collections: CustomCollection[];
  preferences: UserPreferences;
  syncStatus: SyncStatus;
  userDisplay: {
    name: string;
    email?: string;
    providerLabel: string;
  };
  isPreviewMode?: boolean;
  onSaveItem: (item: VaultItem) => Promise<void> | void;
  onDeleteItemPermanently: (itemId: string) => Promise<void> | void;
  onCreateCollection: (name: string) => Promise<void> | void;
  onLockVault: () => void;
  onOpenSettings: () => void;
  onRetrySync?: () => void;
}

export const VaultDashboard: React.FC<VaultDashboardProps> = ({
  items,
  collections,
  preferences,
  syncStatus,
  userDisplay,
  isPreviewMode = false,
  onSaveItem,
  onDeleteItemPermanently,
  onCreateCollection,
  onLockVault,
  onOpenSettings,
  onRetrySync,
}) => {
  const [activeSection, setActiveSection] = useState<SidebarSection>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    const firstActive = items.find((i) => !i.trashedAt);
    return firstActive?.id ?? null;
  });
  const [listFilterQuery, setListFilterQuery] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [prefilledPwd, setPrefilledPwd] = useState<string | undefined>(undefined);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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
        setCommandOpen((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingItem(null);
        setPrefilledPwd(undefined);
        setModalOpen(true);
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

    if (!listFilterQuery.trim()) return base;
    if (activeSection === 'trash') {
      const q = listFilterQuery.toLowerCase();
      return base.filter((i) => i.title.toLowerCase().includes(q));
    }
    const baseIds = new Set(base.map((b) => b.id));
    return smartSearchVault(items, listFilterQuery)
      .map((m) => m.item)
      .filter((i) => baseIds.has(i.id));
  }, [items, activeSection, listFilterQuery]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? filteredItems[0] ?? null,
    [items, selectedItemId, filteredItems]
  );

  const sectionTitle = useMemo(() => {
    if (activeSection === 'all') return 'All Items';
    if (activeSection === 'favorites') return 'Favorites';
    if (activeSection === 'recent') return 'Recently Added';
    if (activeSection === 'trash') return 'Trash';
    if (activeSection.startsWith('collection:')) {
      const colId = activeSection.slice('collection:'.length);
      return collections.find((c) => c.id === colId)?.name ?? 'Collection';
    }
    if (activeSection in CATEGORY_LABELS) {
      return CATEGORY_LABELS[activeSection as BuiltInCategory];
    }
    return 'Vault';
  }, [activeSection, collections]);

  const handleCopyField = async (value: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        showToast(`${label} copied (auto-clear attempt in ${preferences.clipboardClearSeconds}s)`);
        window.setTimeout(() => {
          if (document.hasFocus() && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText('').catch(() => {});
          }
        }, preferences.clipboardClearSeconds * 1000);
      }
    } catch {
      showToast(`Unable to access clipboard automatically for ${label}.`);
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
    showToast('Updated collection assignment');
  };

  const handleMoveToTrash = async (itemId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    await onSaveItem({
      ...target,
      trashedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    showToast(`Moved "${target.title}" to Trash`);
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
    setSelectedItemId(item.id);
    if (
      activeSection === 'overview' ||
      activeSection === 'generator' ||
      activeSection === 'security'
    ) {
      setActiveSection('all');
    }
    setMobileDetailOpen(true);
  };

  const defaultNewCategory: BuiltInCategory =
    activeSection in CATEGORY_LABELS ? (activeSection as BuiltInCategory) : 'email';

  const isToolView =
    activeSection === 'overview' ||
    activeSection === 'generator' ||
    activeSection === 'security';

  return (
    <div className="flex h-full min-h-[640px] flex-col bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0]">
      {/* Dashboard Top Bar */}
      <header className="flex items-center justify-between gap-4 border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle vault navigation"
            className="rounded-lg p-1.5 hover:bg-[#191919]/6 dark:hover:bg-[#F4F4F0]/8 lg:hidden cursor-pointer"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <LokWordmark size="sm" />
        </div>

        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          aria-label="Open smart search (Command or Control plus K)"
          className="flex flex-1 max-w-md items-center justify-between gap-3 rounded-xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#F5F3E9]/80 dark:bg-[#101110] px-3 py-1.5 text-xs text-[#777B72] dark:text-[#A4AAA1] hover:border-[#191919]/25 dark:hover:border-[#B8C9B7]/40 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Search credentials locally...</span>
          </span>
          <span className="hidden sm:inline font-mono text-[10px] opacity-75 shrink-0">⌘K</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-[#777B72] dark:text-[#A4AAA1] px-2">
            {isPreviewMode ? (
              <>
                <LockOpen className="h-3.5 w-3.5 text-[#6A8E68] dark:text-[#B8C9B7]" />
                <span>Local Preview</span>
              </>
            ) : syncStatus === 'syncing' ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Syncing</span>
              </>
            ) : syncStatus === 'error' || syncStatus === 'offline' ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="inline-flex items-center gap-1 text-[#B94A48] hover:underline cursor-pointer"
              >
                <CloudOff className="h-3.5 w-3.5" />
                <span>Retry Sync</span>
              </button>
            ) : (
              <>
                <Cloud className="h-3.5 w-3.5 text-[#6A8E68] dark:text-[#B8C9B7]" />
                <span>Synced</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setPrefilledPwd(undefined);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#191919] dark:bg-[#B8C9B7] px-3 py-1.5 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Quick Add</span>
          </button>

          <div className="hidden xl:block">
            <ThemeSwitcher compact />
          </div>

          <div
            className="hidden sm:flex items-center gap-2 rounded-lg border border-[#191919]/10 dark:border-[#F4F4F0]/12 px-2.5 py-1 text-xs"
            title={userDisplay.providerLabel}
          >
            <span className="max-w-[110px] truncate font-medium">{userDisplay.name}</span>
          </div>
        </div>
      </header>

      {/* Main Three-Panel Body */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop Sidebar + Mobile Drawer */}
        <div
          className={`${
            mobileNavOpen ? 'absolute inset-y-0 left-0 z-30 w-64 shadow-xl' : 'hidden'
          } lg:static lg:block lg:w-60 shrink-0 h-full`}
        >
          <VaultSidebar
            activeSection={activeSection}
            onSelectSection={(sec) => {
              setActiveSection(sec);
              setMobileNavOpen(false);
              setMobileDetailOpen(false);
            }}
            collections={collections}
            onCreateCollection={onCreateCollection}
            counts={counts}
            onLockVault={onLockVault}
            onOpenSettings={onOpenSettings}
            isPreviewMode={isPreviewMode}
          />
        </div>

        {/* Center + Right Area */}
        {isToolView ? (
          <main className="flex-1 overflow-y-auto bg-[#F5F3E9]/50 dark:bg-[#101110]">
            {activeSection === 'overview' && (
              <VaultOverview
                report={securityReport}
                onAddNew={() => {
                  setEditingItem(null);
                  setPrefilledPwd(undefined);
                  setModalOpen(true);
                }}
                onSelectItem={handleOpenItem}
                onOpenSecurity={() => setActiveSection('security')}
              />
            )}
            {activeSection === 'generator' && (
              <PasswordGeneratorView
                onCopySecret={handleCopyField}
                onSaveToVault={(pwd) => {
                  setEditingItem(null);
                  setPrefilledPwd(pwd);
                  setModalOpen(true);
                }}
              />
            )}
            {activeSection === 'security' && (
              <SecurityCenterView
                report={securityReport}
                autoLockMinutes={preferences.autoLockMinutes}
                revealDurationSeconds={preferences.revealDurationSeconds}
                onInspectItem={handleOpenItem}
                onOpenSettings={onOpenSettings}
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
                onSearchChange={setListFilterQuery}
                onSelect={(it) => {
                  setSelectedItemId(it.id);
                  setMobileDetailOpen(true);
                }}
                onAddNew={() => {
                  setEditingItem(null);
                  setPrefilledPwd(undefined);
                  setModalOpen(true);
                }}
                isTrash={activeSection === 'trash'}
              />
            </div>

            <main
              className={`${
                mobileDetailOpen ? 'block' : 'hidden md:block'
              } flex-1 min-w-0 h-full bg-[#F5F3E9]/45 dark:bg-[#101110]`}
            >
              <CredentialDetail
                item={selectedItem}
                collections={collections}
                revealDurationSeconds={preferences.revealDurationSeconds}
                onEdit={(it) => {
                  setEditingItem(it);
                  setPrefilledPwd(undefined);
                  setModalOpen(true);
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

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        items={items}
        onSelectItem={handleOpenItem}
      />

      <CredentialModal
        open={modalOpen}
        initialItem={editingItem}
        prefilledPassword={prefilledPwd}
        defaultCategory={defaultNewCategory}
        collections={collections}
        onClose={() => setModalOpen(false)}
        onSave={async (saved) => {
          await onSaveItem(saved);
          setSelectedItemId(saved.id);
          showToast(editingItem ? `Updated "${saved.title}"` : `Encrypted & saved "${saved.title}"`);
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#191919] dark:bg-[#FDFCF8] px-4 py-2.5 text-xs font-medium text-[#F5F3E9] dark:text-[#191919] shadow-lg"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[#B8C9B7] dark:text-[#4F704D]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
