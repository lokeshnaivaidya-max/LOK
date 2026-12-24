import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyRound, Shuffle, SlidersHorizontal, ShieldCheck, LockKeyhole, Bell,
  CheckCircle2,
  ChevronDown,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type {
  BuiltInCategory,
  CustomCollection,
  SecurityEventRecord,
  SidebarSection,
  SyncStatus,
  UserPreferences,
  UserSessionRecord,
  VaultConfigRecord,
  VaultItem,
} from '../../types/vault';
import { useElapsedSeconds } from '../../hooks/useElapsedSeconds';
import { attemptClipboardClear } from '../../lib/security/clipboard';
import { analyzeVaultSecurity } from '../../lib/security/passwordAnalysis';
import {
  readSafeNavigationState,
  saveSafeNavigationState,
} from '../../lib/security/sessionLifecycle';
import { smartSearchVault } from '../../lib/search/smartSearch';
import { deletePasswordHistoryEntry } from '../../lib/vault/passwordHistory';
import {
  logNonSensitiveSecurityEvent,
} from '../../lib/supabase/vaultSync';
import {
  useEscapeLayer,
  useShortcutPlatform,
  useVaultShortcuts,
} from '../../hooks/useKeyboardShortcuts';
import { getShortcutCompactBadge } from '../../lib/keyboard/shortcuts';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { CATEGORY_LABELS, VaultSidebar } from './VaultSidebar';
import { CredentialList, type ListSortMode } from './CredentialList';
import { CredentialDetail } from './CredentialDetail';
import { CredentialFormView } from './CredentialFormView';
import { PasswordGeneratorView } from './PasswordGeneratorView';
import { PasswordImportView } from './PasswordImportView';
import { SecurityCenterView } from './SecurityCenterView';
import {
  SettingsView,
  type SettingsFactorItem,
  type SettingsTab,
} from './SettingsPage';
import { UniversalSearch } from './UniversalSearch';

interface VaultDashboardProps {
  userId: string;
  config: VaultConfigRecord;
  items: VaultItem[];
  collections: CustomCollection[];
  preferences: UserPreferences;
  syncStatus: SyncStatus;
  lastVaultLoadMs?: number | null;
  userDisplay: {
    name: string;
    email?: string;
    providerLabel: string;
  };
  initialSection?: SidebarSection;
  sessions?: UserSessionRecord[];
  currentSessionKeyHash?: string;
  securityEvents?: SecurityEventRecord[];
  mfaFactors?: SettingsFactorItem[];
  onRefreshSecurityState?: () => Promise<void>;
  onMarkSecurityEventsRead?: () => Promise<void>;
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
  onAccountDeleted?: () => void;
  onSignOut: () => void;
  onLockVault: () => void;
  onRetrySync?: () => void;
  onOpenShortcuts?: () => void;
}

export const VaultDashboard: React.FC<VaultDashboardProps> = ({
  userId,
  config,
  items,
  collections,
  preferences,
  syncStatus,
  lastVaultLoadMs,
  userDisplay,
  initialSection = 'all',
  sessions = [],
  currentSessionKeyHash,
  securityEvents = [],
  mfaFactors = [],
  onRefreshSecurityState,
  onMarkSecurityEventsRead,
  onSaveItem,
  onDeleteItemPermanently,
  onCreateCollection,
  onUpdatePreferences,
  onRotateConfig,
  onImportItems,
  onVaultDeleted,
  onAccountDeleted,
  onSignOut,
  onLockVault,
  onRetrySync,
  onOpenShortcuts,
}) => {
  const shortcutPlatform = useShortcutPlatform();
  const searchShortcutBadge = getShortcutCompactBadge('open_search', shortcutPlatform);
  const restoredNavRef = useRef(readSafeNavigationState('/vault'));
  const [activeSection, setActiveSection] = useState<SidebarSection>(() => {
    if (initialSection !== 'all') return initialSection;
    return restoredNavRef.current?.activeSection ?? initialSection;
  });
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    const firstActive = items.find((i) => !i.trashedAt);
    return firstActive?.id ?? null;
  });
  const [listFilterQuery, setListFilterQuery] = useState('');
  const [sortMode, setSortMode] = useState<ListSortMode>(
    () => restoredNavRef.current?.sortMode ?? 'az'
  );
  const [searchOpen, setSearchOpen] = useState(false);

  // Inline create / edit / import modes inside workspace main area
  const [formOpen, setFormOpen] = useState(false);
  const [formDirty, setFormDirty] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>(
    () => restoredNavRef.current?.settingsTab ?? 'security'
  );
  const [activityDrawerOpen, setActivityDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [prefilledPwd, setPrefilledPwd] = useState<string | undefined>(undefined);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const prevInitialSectionRef = useRef<SidebarSection>(initialSection);
  useEffect(() => {
    if (prevInitialSectionRef.current === initialSection) return;
    prevInitialSectionRef.current = initialSection;
    setActiveSection(initialSection);
    setFormOpen(false);
    setImportOpen(false);
  }, [initialSection]);

  useEffect(() => {
    saveSafeNavigationState({
      pathname: activeSection === 'settings' ? '/settings' : '/vault',
      activeSection,
      sortMode,
      settingsTab: settingsInitialTab,
    });
  }, [activeSection, sortMode, settingsInitialTab]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const runAfterUnsavedCheck = useCallback(
    (action: () => void) => {
      if (formOpen && formDirty) {
        setPendingNavAction(() => action);
        return;
      }
      action();
    },
    [formOpen, formDirty]
  );

  // Centralized Escape layers for workspace overlays and drawers
  useEscapeLayer('vault-discard-nav-confirm', Boolean(pendingNavAction), 65, () =>
    setPendingNavAction(null)
  );
  useEscapeLayer('vault-activity-drawer', activityDrawerOpen, 50, () =>
    setActivityDrawerOpen(false)
  );
  useEscapeLayer('vault-mobile-nav', mobileNavOpen, 45, () => setMobileNavOpen(false));
  useEscapeLayer('vault-import-view', importOpen, 30, () => setImportOpen(false));

  useEscapeLayer('gallery-detail', mobileDetailOpen && !formOpen && !importOpen && !['settings','generator','security'].includes(activeSection), 5, () => setMobileDetailOpen(false));
  // Centralized unlocked vault keyboard shortcuts
  useVaultShortcuts(true, {
    onOpenSearch: () => setSearchOpen((v) => !v),
    onNewCredential: () =>
      runAfterUnsavedCheck(() => {
        setImportOpen(false);
        setEditingItem(null);
        setPrefilledPwd(undefined);
        setFormDirty(false);
        setFormOpen(true);
      }),
    onLockVault: () => onLockVault(),
    onOpenGenerator: () =>
      runAfterUnsavedCheck(() => {
        setFormOpen(false);
        setImportOpen(false);
        setActiveSection('generator');
        setMobileNavOpen(false);
      }),
    onOpenFavorites: () =>
      runAfterUnsavedCheck(() => {
        setFormOpen(false);
        setImportOpen(false);
        setActiveSection('favorites');
        setMobileNavOpen(false);
      }),
    onOpenSecurityCenter: () =>
      runAfterUnsavedCheck(() => {
        setFormOpen(false);
        setImportOpen(false);
        setActiveSection('security');
        setMobileNavOpen(false);
      }),
    onSyncVault: () => {
      onRetrySync?.();
      showToast('Syncing vault...');
    },
  });

  const syncElapsed = useElapsedSeconds(syncStatus === 'syncing');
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
    () => filteredItems.find((i) => i.id === selectedItemId) ?? filteredItems[0] ?? null,
    [selectedItemId, filteredItems]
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

  const copyVersion = useRef(0);
  const clipboardTimer = useRef<number | null>(null);
  useEffect(() => () => {
    copyVersion.current += 1;
    if (clipboardTimer.current !== null) window.clearTimeout(clipboardTimer.current);
  }, []);

  const handleCopyField = async (value: string, label: string): Promise<boolean> => {
    const version = ++copyVersion.current;
    if (clipboardTimer.current !== null) window.clearTimeout(clipboardTimer.current);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(value);
      if (version !== copyVersion.current) return false;
      showToast(`${label} copied`);
      if (preferences.clipboardClearSeconds > 0) {
        clipboardTimer.current = window.setTimeout(() => {
          void attemptClipboardClear(value, () => version === copyVersion.current);
        }, preferences.clipboardClearSeconds * 1000);
      }
      return true;
    } catch {
      showToast(`Unable to access clipboard for ${label}`);
      return false;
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
    setMobileDetailOpen(true);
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

  const handleDeleteHistoryEntry = async (itemId: string, entryId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    await onSaveItem({
      ...target,
      passwordHistory: deletePasswordHistoryEntry(target.passwordHistory, entryId),
      updatedAt: new Date().toISOString(),
    });
    showToast('Removed password history entry');
  };

  const handleOpenItem = (item: VaultItem) => {
    setFormOpen(false);
    setImportOpen(false);
    setSelectedItemId(item.id);
    if (!filteredItems.some(entry=>entry.id===item.id)) {
      setActiveSection(item.trashedAt?'trash':'all');
      setListFilterQuery('');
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
  const unreadEventsCount = useMemo(
    () => securityEvents.filter((e) => !e.readAt).length,
    [securityEvents]
  );

  const [markingActivity, setMarkingActivity] = useState(false);
  const [activityError, setActivityError] = useState('');
  const handleMarkAllRead = async () => {
    if (markingActivity || !unreadEventsCount || !onMarkSecurityEventsRead) return;
    setMarkingActivity(true);
    setActivityError('');
    try { await onMarkSecurityEventsRead(); }
    catch { setActivityError('Could not mark activity as read. Please try again.'); }
    finally { setMarkingActivity(false); }
  };

  const revealDetail = useCallback((node: HTMLDivElement | null) => {
    if(node) node.scrollIntoView({block:'nearest'});
  }, []);
  const navigateVault = (sec: SidebarSection) => runAfterUnsavedCheck(() => {
    setFormOpen(false);
    setImportOpen(false);
    setMobileNavOpen(false);
    setMobileDetailOpen(false);
    setListFilterQuery('');
    setActiveSection(sec);
  });
  const dock = [
    ['all','Vault',KeyRound], ['generator','Generator',Shuffle],
    ['settings','Settings',SlidersHorizontal], ['security','Security',ShieldCheck],
  ] as const;

  return (
    <div className="lok-shell flex h-full min-h-0 flex-col bg-[#FFFFFF] dark:bg-[#050505] text-[#090909] dark:text-[#FFFFFF]">
      {/* Top Workspace Bar (Matches Screen 08–13) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#090909]/10 dark:border-white/12 bg-[#FFFFFF] dark:bg-[#050505] px-4 lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle vault navigation"
            className="lg:hidden rounded-lg p-1.5 text-[#090909] dark:text-[#FFFFFF] hover:bg-[#090909]/6 dark:hover:bg-white/8 cursor-pointer"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <LokBrandLogo size="xs" />
          <span className="hidden sm:inline-block h-4 w-px bg-[#090909]/12 dark:bg-white/14" aria-hidden="true" />
          <button
            type="button"
            onClick={() => navigateVault('all')}
            className="hidden sm:inline-flex items-center gap-1 text-sm font-medium text-[#090909] dark:text-[#FFFFFF] hover:text-[#333333] dark:hover:text-[#DDDDDD] cursor-pointer"
          >
            <span>My vault</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true" />
          </button>
        </div>

        {/* Center search trigger */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label={`Search anything (${searchShortcutBadge})`}
          className="flex flex-1 max-w-sm items-center justify-between gap-3 rounded-full border border-[#090909]/15 dark:border-white/16 px-4 py-2.5 text-xs text-[#535353] dark:text-[#BBBBBB] hover:border-[#333333] dark:hover:border-[#DDDDDD] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Search anything...</span>
          </span>
          <span className="hidden sm:inline font-mono text-[10px] text-[#535353] dark:text-[#BBBBBB] shrink-0">
            {searchShortcutBadge}
          </span>
        </button>

        {/* Right actions */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-[#535353] dark:text-[#BBBBBB]">
            {syncStatus === 'syncing' ? (
              <>
                <RefreshCw className="h-3 w-3 animate-spin text-[#333333] dark:text-[#DDDDDD]" />
                <span role="status">{syncElapsed >= 5 ? `Syncing securely… ${syncElapsed}s` : 'Syncing securely…'}</span>
              </>
            ) : syncStatus === 'error' || syncStatus === 'offline' || syncStatus === 'conflict' ? (
              <button
                type="button"
                onClick={onRetrySync}
                className="text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
              >
                {syncStatus === 'conflict' ? 'Sync conflict' : 'Retry sync'}
              </button>
            ) : (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[#333333] dark:bg-[#DDDDDD]" aria-hidden="true" />
                <span title={lastVaultLoadMs == null ? undefined : `Last vault load: ${(lastVaultLoadMs / 1000).toFixed(1)}s (including local decryption)`}>{syncStatus === 'synced' ? 'Synced' : 'Ready'}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => runAfterUnsavedCheck(() => {
              setFormOpen(false);
              setImportOpen(true);
            })}
            title="Import passwords from Chrome, Edge, Firefox, Bitwarden, or 1Password"
            aria-label="Import passwords"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#090909]/15 dark:border-white/16 bg-[#FFFFFF] dark:bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#EAEAEA]/45 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={() => setActivityDrawerOpen((v) => !v)}
            aria-label={`Security notifications (${unreadEventsCount} unread)`}
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-[#535353] dark:text-[#BBBBBB] hover:bg-[#EAEAEA]/50 dark:hover:bg-white/10 hover:text-[#090909] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadEventsCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#909090] px-1 text-[9px] font-bold text-[#090909]">
                {unreadEventsCount > 9 ? '9+' : unreadEventsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => runAfterUnsavedCheck(() => {
              setImportOpen(false);
              setEditingItem(null);
              setPrefilledPwd(undefined);
              setFormOpen(true);
            })}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">New item</span>
          </button>

          <ThemeToggle monochrome />
          <button
            type="button"
            onClick={() => runAfterUnsavedCheck(() => {
              setFormOpen(false);
              setImportOpen(false);
              setSettingsInitialTab('profile');
              setActiveSection('settings');
            })}
            title={`${userDisplay.name} · ${userDisplay.providerLabel}`}
            aria-label="Account and settings"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EAEAEA] dark:bg-[#202020] font-medium text-xs text-[#333333] dark:text-[#DDDDDD] cursor-pointer"
          >
            {avatarInitial}
          </button>
        </div>
      </header>

      {syncStatus === 'conflict' && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B94A48]/25 dark:border-[#F87171]/35 bg-[#EAEAEA] dark:bg-[#202020] px-4 py-2 text-xs text-[#090909] dark:text-[#FFFFFF] lg:px-6"
        >
          <span>
            Another session updated an item while you were editing. Reload the latest synced version
            to resolve safely.
          </span>
          <button
            type="button"
            onClick={onRetrySync}
            className="font-medium text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
          >
            Reload latest from cloud
          </button>
        </div>
      )}

      {/* Main Three-Panel Body */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {pendingNavAction && (
          <div
            role="alertdialog"
            aria-label="Unsaved credential changes"
            className="absolute inset-x-0 top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-[#909090]/35 bg-[#EAEAEA] dark:bg-[#202020] px-4 py-2.5 text-xs text-[#090909] dark:text-[#FFFFFF] lg:px-6"
          >
            <span>You have unsaved changes in this credential form.</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPendingNavAction(null)}
                className="font-medium text-[#090909] dark:text-[#FFFFFF] hover:underline cursor-pointer"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = pendingNavAction;
                  setPendingNavAction(null);
                  setFormDirty(false);
                  next();
                }}
                className="font-medium text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
              >
                Discard &amp; continue
              </button>
            </div>
          </div>
        )}

        {mobileNavOpen && <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/25 z-20 lg:hidden" onClick={()=>setMobileNavOpen(false)} />}
        {/* Left Sidebar */}
        <div
          className={`${
            mobileNavOpen ? 'absolute inset-y-0 left-0 z-30 w-60 shadow-xl lg:static lg:shadow-none' : 'hidden lg:block lg:w-60'
          } shrink-0 h-full`}
        >
          <VaultSidebar
            activeSection={activeSection}
            onSelectSection={navigateVault}
            collections={collections}
            onCreateCollection={onCreateCollection}
            counts={counts}
            onLockVault={onLockVault}
            onOpenSettings={() => {
              runAfterUnsavedCheck(() => {
                setFormOpen(false);
                setImportOpen(false);
                setSettingsInitialTab('security');
                setActiveSection('settings');
                setMobileNavOpen(false);
              });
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
              passwordHistoryEnabled={preferences.passwordHistoryEnabled}
              passwordHistoryLimit={preferences.passwordHistoryLimit}
              onDirtyChange={setFormDirty}
              onCancel={() => {
                setFormDirty(false);
                setFormOpen(false);
                setEditingItem(null);
              }}
              onSave={async (saved) => {
                await onSaveItem(saved);
                setSelectedItemId(saved.id);
                if (!editingItem) {
                  setActiveSection('all');
                  setListFilterQuery('');
                  setMobileDetailOpen(false);
                }
                setFormDirty(false);
                setFormOpen(false);
                setEditingItem(null);
                showToast(editingItem ? `Updated "${saved.title}"` : `Saved "${saved.title}"`);
              }}
            />
          </main>
        ) : importOpen ? (
          <main className="flex-1 min-w-0 h-full">
            <PasswordImportView
              existingItems={items}
              onCancel={() => setImportOpen(false)}
              onConfirmImport={async (importedItems, importedCols) => {
                await onImportItems(importedItems, importedCols);
                await logNonSensitiveSecurityEvent(userId, 'passwords_imported', {
                  eventSummary: `Imported ${importedItems.length} credentials locally into vault.`,
                }).catch(() => {});
                setImportOpen(false);
                showToast(`Imported ${importedItems.length} encrypted credentials`);
                await onRefreshSecurityState?.();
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
                items={items}
                report={securityReport}
                autoLockMinutes={preferences.autoLockMinutes}
                revealDurationSeconds={preferences.revealDurationSeconds}
                onInspectItem={handleOpenItem}
                onOpenSettings={() => {
                  setSettingsInitialTab('security');
                  setActiveSection('settings');
                }}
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
                sessions={sessions}
                currentSessionKeyHash={currentSessionKeyHash}
                securityEvents={securityEvents}
                mfaFactors={mfaFactors}
                initialTab={settingsInitialTab}
                onTabChange={setSettingsInitialTab}
                onUpdatePreferences={onUpdatePreferences}
                onRotateConfig={onRotateConfig}
                onImportItems={onImportItems}
                onRefreshSecurityState={onRefreshSecurityState}
                onOpenPasswordImport={() => setImportOpen(true)}
                onOpenShortcuts={onOpenShortcuts}
                onVaultDeleted={onVaultDeleted}
                onAccountDeleted={onAccountDeleted}
                onSignOut={onSignOut}
              />
            )}
          </main>
        ) : (
          <main className="lok-workspace flex-1 min-w-0 h-full overflow-y-auto" key={activeSection}>
              <CredentialList
                title={sectionTitle}
                loading={syncStatus === 'syncing' && items.length === 0}
                items={filteredItems}
                selectedId={mobileDetailOpen ? selectedItemId : null}
                collections={collections}
                section={activeSection}
                navigate={navigateVault}
                toggleStar={(it)=>void handleToggleFavorite(it).catch(()=>showToast('Could not update favorite'))}
                searchQuery={listFilterQuery}
                sortMode={sortMode}
                onSortChange={setSortMode}
                onSearchChange={setListFilterQuery}
                onSelect={(it) => {
                  setSelectedItemId(it.id);
                  setMobileDetailOpen(!mobileDetailOpen || selectedItemId !== it.id);
                }}
                onAddNew={() => {
                  setEditingItem(null);
                  setPrefilledPwd(undefined);
                  setFormOpen(true);
                }}
                isTrash={activeSection === 'trash'}
              >
              <div className="lok-detail" ref={revealDetail}>
              <CredentialDetail
                key={selectedItem?.id ?? "none"}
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
                  try {
                    await onDeleteItemPermanently(id);
                    showToast('Credential permanently erased');
                  } catch {
                    showToast('Unable to delete credential. Try again.');
                  }
                }}
                onDeleteHistoryEntry={handleDeleteHistoryEntry}
                onCopyField={handleCopyField}
                onBackMobile={() => setMobileDetailOpen(false)}
              />
              </div>
              </CredentialList>
          </main>
        )}
      </div>
      {!formOpen && !importOpen && <nav className="lok-dock lg:hidden" aria-label="Vault tools">
        {dock.map(([id,label,Icon])=><button key={id} aria-current={(id==='all'?!isToolView:activeSection===id)?'page':undefined} onClick={()=>navigateVault(id)}><Icon size={17}/>{label}</button>)}
        <button onClick={onLockVault}><LockKeyhole size={17}/>Lock vault</button>
      </nav>}

      {/* Security Activity Slide-over Drawer */}
      {activityDrawerOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#090909]/25">
          <div
            role="dialog"
            aria-label="Security activity notifications"
            className="flex h-full w-full max-w-sm flex-col bg-[#FFFFFF] dark:bg-[#121212] border-l border-[#090909]/12 dark:border-white/14 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#090909]/10 dark:border-white/12 px-5 py-4">
              <div>
                <h2 className="font-serif text-xl text-[#090909] dark:text-[#FFFFFF]">Security Activity</h2>
                <p className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">
                  Recent sign-ins, recovery, MFA, and export events
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivityDrawerOpen(false)}
                aria-label="Close security notifications"
                className="text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-[#090909]/8 dark:border-white/10 px-5 py-2.5 text-xs">
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingActivity || !unreadEventsCount}
                className="disabled:opacity-40 font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
              >
                {markingActivity ? 'Marking…' : unreadEventsCount ? 'Mark all read' : 'All read'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivityDrawerOpen(false);
                  setFormOpen(false);
                  setImportOpen(false);
                  setSettingsInitialTab('sessions');
                  setActiveSection('settings');
                }}
                className="text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
              >
                Manage sessions &amp; alerts
              </button>
            </div>

            {activityError && <p role="alert" className="px-5 py-3 text-xs border-b">{activityError}</p>}
            <div className="flex-1 overflow-y-auto divide-y divide-[#090909]/8 dark:divide-white/10 px-5">
              {securityEvents.length === 0 ? (
                <div className="py-8 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  No security events recorded yet.
                </div>
              ) : (
                securityEvents.map((evt) => (
                  <div key={evt.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#090909] dark:text-[#FFFFFF]">
                        {evt.eventSummary || evt.eventType.replaceAll('_', ' ')}
                      </span>
                      {!evt.readAt && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#909090] shrink-0" />
                      )}
                    </div>
                    {evt.deviceSummary && (
                      <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">{evt.deviceSummary}</div>
                    )}
                    <div className="font-mono text-[10px] text-[#535353] dark:text-[#BBBBBB]">
                      {new Date(evt.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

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
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] shadow-md"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[#EAEAEA] dark:text-[#333333]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
