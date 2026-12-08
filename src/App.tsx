import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type {
  CustomCollection,
  SyncStatus,
  UserPreferences,
  VaultConfigRecord,
  VaultItem,
} from './types/vault';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase/client';
import {
  deleteEncryptedItemPermanently,
  fetchEncryptedCollections,
  fetchEncryptedItems,
  fetchUserPreferences,
  fetchVaultConfig,
  syncEncryptedItem,
  upsertEncryptedCollection,
} from './lib/supabase/vaultSync';
import {
  decryptVaultCollection,
  decryptVaultItem,
  encryptVaultCollection,
  encryptVaultItem,
} from './lib/crypto/vaultCrypto';
import { ThemeProvider } from './hooks/useTheme';
import { useRouter } from './hooks/useRouter';
import { LandingPage } from './components/landing/LandingPage';
import { AuthPage } from './components/auth/AuthPage';
import { AuthCallbackPage } from './components/auth/AuthCallbackPage';
import { OnboardingPage } from './components/vault/OnboardingPage';
import { VaultUnlockPage } from './components/vault/VaultUnlockPage';
import { VaultDashboard } from './components/vault/VaultDashboard';
import { SettingsPage } from './components/vault/SettingsPage';

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'system',
  autoLockMinutes: 10,
  revealDurationSeconds: 20,
  clipboardClearSeconds: 30,
};

function LokApplicationShell() {
  const { pathname, search, navigate } = useRouter();
  const configured = isSupabaseConfigured();

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!configured);
  const [vaultConfig, setVaultConfig] = useState<VaultConfigRecord | null>(null);
  const [configLoaded, setConfigLoaded] = useState(false);

  // Strictly in-memory only — never stored in localStorage/sessionStorage
  const [vek, setVek] = useState<CryptoKey | null>(null);
  const [items, setItems] = useState<VaultItem[]>([]);
  const [collections, setCollections] = useState<CustomCollection[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');

  const clearMemoryVault = useCallback(() => {
    setVek(null);
    setItems([]);
    setCollections([]);
  }, []);

  // Subscribe to Supabase Auth session
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        clearMemoryVault();
        setVaultConfig(null);
        setConfigLoaded(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [clearMemoryVault]);

  // Fetch vault config & preferences when authenticated
  useEffect(() => {
    if (!session) return;
    let active = true;
    setConfigLoaded(false);

    Promise.all([
      fetchVaultConfig(session.user.id),
      fetchUserPreferences(session.user.id),
    ])
      .then(([cfg, prefs]) => {
        if (!active) return;
        setVaultConfig(cfg);
        setPreferences(prefs);
        setConfigLoaded(true);
      })
      .catch(() => {
        if (active) setConfigLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [session]);

  // Load and decrypt items into memory when VEK is unlocked
  const loadAndDecryptVault = useCallback(
    async (activeKey: CryptoKey, userId: string) => {
      setSyncStatus('syncing');
      try {
        const [encItems, encCollections] = await Promise.all([
          fetchEncryptedItems(userId),
          fetchEncryptedCollections(userId),
        ]);
        const decItems = await Promise.all(
          encItems.map((rec) => decryptVaultItem(activeKey, rec))
        );
        const decCols = await Promise.all(
          encCollections.map((rec) => decryptVaultCollection(activeKey, rec))
        );
        setItems(decItems);
        setCollections(decCols);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    },
    []
  );

  // Inactivity auto-lock timer
  const lockTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!vek) return;

    const resetTimer = () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = window.setTimeout(() => {
        clearMemoryVault();
      }, preferences.autoLockMinutes * 60_000);
    };

    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [vek, preferences.autoLockMinutes, clearMemoryVault]);

  const handleSignOut = async () => {
    clearMemoryVault();
    setVaultConfig(null);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    navigate('/');
  };

  const handleSaveItem = async (item: VaultItem) => {
    if (!session || !vek) return;
    setSyncStatus('syncing');
    const existing = items.find((i) => i.id === item.id);
    const expectedRevision = existing ? existing.revision : 1;

    try {
      const encrypted = await encryptVaultItem(vek, session.user.id, item);
      const { revision, updatedAt } = await syncEncryptedItem(encrypted, expectedRevision);
      const finalized: VaultItem = { ...item, revision, updatedAt };
      setItems((prev) => {
        const idx = prev.findIndex((i) => i.id === finalized.id);
        if (idx === -1) return [finalized, ...prev];
        const next = [...prev];
        next[idx] = finalized;
        return next;
      });
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus(
        err instanceof Error && err.name === 'SyncConflictError' ? 'conflict' : 'error'
      );
      throw err;
    }
  };

  const handleDeletePermanently = async (itemId: string) => {
    if (!session) return;
    setSyncStatus('syncing');
    try {
      await deleteEncryptedItemPermanently(session.user.id, itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      setSyncStatus('synced');
    } catch {
      setSyncStatus('error');
    }
  };

  const handleCreateCollection = async (name: string) => {
    if (!session || !vek) return;
    const now = new Date().toISOString();
    const col: CustomCollection = {
      id: globalThis.crypto.randomUUID(),
      name,
      accent: 'sage',
      createdAt: now,
      updatedAt: now,
      revision: 1,
    };
    const encrypted = await encryptVaultCollection(vek, session.user.id, col);
    await upsertEncryptedCollection(encrypted);
    setCollections((prev) => [...prev, col]);
  };

  const handleImportItems = async (
    importedItems: VaultItem[],
    importedCols: CustomCollection[]
  ) => {
    if (!session || !vek) return;
    for (const col of importedCols) {
      const encCol = await encryptVaultCollection(vek, session.user.id, col);
      await upsertEncryptedCollection(encCol);
    }
    for (const item of importedItems) {
      const normalized = { ...item, id: globalThis.crypto.randomUUID(), revision: 1 };
      const encItem = await encryptVaultItem(vek, session.user.id, normalized);
      await syncEncryptedItem(encItem, 1);
    }
    await loadAndDecryptVault(vek, session.user.id);
  };

  const userDisplay = {
    name:
      (session?.user.user_metadata?.full_name as string | undefined) ||
      (session?.user.user_metadata?.name as string | undefined) ||
      session?.user.email?.split('@')[0] ||
      'Vault Owner',
    email: session?.user.email,
    providerLabel: (session?.user.app_metadata?.provider as string | undefined) || 'OAuth',
  };

  if (pathname === '/auth/callback') {
    return <AuthCallbackPage onNavigate={navigate} />;
  }

  if (pathname === '/auth') {
    if (session && configLoaded) {
      return vaultConfig ? (
        <VaultUnlockPage
          config={vaultConfig}
          userName={userDisplay.name}
          userEmail={userDisplay.email}
          onUnlock={(unlockedKey) => {
            setVek(unlockedKey);
            loadAndDecryptVault(unlockedKey, session.user.id);
            navigate('/vault', true);
          }}
          onSignOut={handleSignOut}
        />
      ) : (
        <OnboardingPage
          userId={session.user.id}
          userName={userDisplay.name}
          userEmail={userDisplay.email}
          onComplete={(cfg, unlockedKey) => {
            setVaultConfig(cfg);
            setVek(unlockedKey);
            navigate('/vault', true);
          }}
          onSignOut={handleSignOut}
        />
      );
    }
    return <AuthPage onNavigate={navigate} />;
  }

  if (pathname === '/onboarding') {
    if (!authReady) return null;
    if (!session) return <AuthPage onNavigate={navigate} />;
    return (
      <OnboardingPage
        userId={session.user.id}
        userName={userDisplay.name}
        userEmail={userDisplay.email}
        onComplete={(cfg, unlockedKey) => {
          setVaultConfig(cfg);
          setVek(unlockedKey);
          navigate('/vault', true);
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  if (pathname === '/vault' || pathname === '/settings') {
    if (!authReady) {
      return (
        <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] flex items-center justify-center text-xs text-[#777B72]">
          Checking session...
        </div>
      );
    }
    if (!session) {
      return <AuthPage onNavigate={navigate} />;
    }
    if (!configLoaded) {
      return (
        <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] flex items-center justify-center text-xs text-[#777B72]">
          Loading encrypted vault configuration...
        </div>
      );
    }
    if (!vaultConfig) {
      return (
        <OnboardingPage
          userId={session.user.id}
          userName={userDisplay.name}
          userEmail={userDisplay.email}
          onComplete={(cfg, unlockedKey) => {
            setVaultConfig(cfg);
            setVek(unlockedKey);
            navigate('/vault', true);
          }}
          onSignOut={handleSignOut}
        />
      );
    }
    if (!vek) {
      return (
        <VaultUnlockPage
          config={vaultConfig}
          userName={userDisplay.name}
          userEmail={userDisplay.email}
          onUnlock={(unlockedKey) => {
            setVek(unlockedKey);
            loadAndDecryptVault(unlockedKey, session.user.id);
          }}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/settings') {
      return (
        <SettingsPage
          userId={session.user.id}
          userDisplay={userDisplay}
          config={vaultConfig}
          items={items}
          collections={collections}
          preferences={preferences}
          onUpdatePreferences={setPreferences}
          onRotateConfig={(nextCfg, nextKey) => {
            setVaultConfig(nextCfg);
            setVek(nextKey);
          }}
          onImportItems={handleImportItems}
          onVaultDeleted={() => {
            clearMemoryVault();
            setVaultConfig(null);
            navigate('/onboarding', true);
          }}
          onSignOut={handleSignOut}
          onBackToVault={() => navigate('/vault')}
        />
      );
    }

    return (
      <div className="h-screen overflow-hidden">
        <VaultDashboard
          items={items}
          collections={collections}
          preferences={preferences}
          syncStatus={syncStatus}
          userDisplay={userDisplay}
          onSaveItem={handleSaveItem}
          onDeleteItemPermanently={handleDeletePermanently}
          onCreateCollection={handleCreateCollection}
          onLockVault={clearMemoryVault}
          onOpenSettings={() => navigate('/settings')}
          onRetrySync={() => loadAndDecryptVault(vek, session.user.id)}
        />
      </div>
    );
  }

  const autostartDemo = new URLSearchParams(search).get('autostart') === '1';

  return (
    <LandingPage
      onNavigate={navigate}
      isAuthenticated={Boolean(session)}
      autostartDemo={autostartDemo}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LokApplicationShell />
    </ThemeProvider>
  );
}
