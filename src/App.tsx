import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
import {
  readCookieConsent,
  saveCookieConsent,
  type CookieConsentState,
} from './lib/privacy/cookieConsent';
import { ThemeProvider } from './hooks/useTheme';
import { useRouter } from './hooks/useRouter';
import { LandingPage } from './components/landing/LandingPage';
import { ErrorView, LokErrorBoundary } from './components/errors/ErrorPage';
import { SeoHeadSync } from './components/seo/SeoHeadSync';
import type { LegalPageKind } from './components/legal/LegalPages';
import {
  CookieNoticeBanner,
  CookiePreferencesModal,
} from './components/privacy/CookiePreferences';

const AuthPage = lazy(() =>
  import('./components/auth/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const AuthCallbackPage = lazy(() =>
  import('./components/auth/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }))
);
const OnboardingPage = lazy(() =>
  import('./components/vault/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const VaultUnlockPage = lazy(() =>
  import('./components/vault/VaultUnlockPage').then((m) => ({ default: m.VaultUnlockPage }))
);
const VaultDashboard = lazy(() =>
  import('./components/vault/VaultDashboard').then((m) => ({ default: m.VaultDashboard }))
);
const LegalPageView = lazy(() =>
  import('./components/legal/LegalPages').then((m) => ({ default: m.LegalPageView }))
);
const HelpPage = lazy(() =>
  import('./components/help/HelpPage').then((m) => ({ default: m.HelpPage }))
);

const RouteLoadingFallback = () => (
  <div className="min-h-screen bg-[#F6F7FA] flex items-center justify-center text-xs text-[#5E657A]">
    Loading LOK...
  </div>
);

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  autoLockMinutes: 10,
  revealDurationSeconds: 20,
  clipboardClearSeconds: 30,
};

function LokApplicationShell() {
  const { pathname, search, navigate } = useRouter();
  const reduceMotion = useReducedMotion();
  const configured = isSupabaseConfigured();

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!configured);
  const [vaultConfig, setVaultConfig] = useState<VaultConfigRecord | null>(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [configError, setConfigError] = useState(false);

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Privacy & browser storage consent
  const [cookieConsent, setCookieConsent] = useState<CookieConsentState>(() =>
    readCookieConsent()
  );
  const [cookieModalOpen, setCookieModalOpen] = useState(false);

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

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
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
        setConfigError(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [clearMemoryVault]);

  const loadConfigAndPrefs = useCallback((userId: string) => {
    setConfigLoaded(false);
    setConfigError(false);
    return Promise.all([fetchVaultConfig(userId), fetchUserPreferences(userId)])
      .then(([cfg, prefs]) => {
        setVaultConfig(cfg);
        setPreferences(prefs);
        setConfigLoaded(true);
      })
      .catch(() => {
        setConfigError(true);
        setConfigLoaded(true);
      });
  }, []);

  // Fetch vault config & preferences when authenticated
  useEffect(() => {
    if (!session) return;
    let active = true;
    setConfigLoaded(false);
    setConfigError(false);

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
        if (!active) return;
        setConfigError(true);
        setConfigLoaded(true);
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
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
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

  const handleUpdateCookieConsent = (functional: boolean) => {
    setCookieConsent(saveCookieConsent(functional));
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

  const searchParams = new URLSearchParams(search);
  const hasRootOAuthCallback =
    pathname === '/' &&
    (searchParams.has('code') || searchParams.has('error_description'));

  const renderRouteContent = () => {
    if (pathname === '/auth/callback' || hasRootOAuthCallback) {
      return <AuthCallbackPage onNavigate={navigate} />;
    }

    if (pathname === '/offline' || (isOffline && (pathname === '/auth' || pathname === '/onboarding'))) {
      return (
        <ErrorView
          variant="offline"
          isAuthenticated={Boolean(session)}
          onNavigate={navigate}
          onRetry={() => window.location.reload()}
        />
      );
    }

    if (pathname === '/403') {
      return (
        <ErrorView
          variant="forbidden"
          isAuthenticated={Boolean(session)}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/help') {
      return (
        <HelpPage
          isAuthenticated={Boolean(session)}
          onNavigate={navigate}
          onOpenCookiePreferences={() => setCookieModalOpen(true)}
        />
      );
    }

    if (
      pathname === '/privacy' ||
      pathname === '/terms' ||
      pathname === '/cookies' ||
      pathname === '/disclaimer' ||
      pathname === '/acceptable-use' ||
      pathname === '/security' ||
      pathname === '/contact'
    ) {
      return (
        <LegalPageView
          kind={pathname.slice(1) as LegalPageKind}
          isAuthenticated={Boolean(session)}
          cookieConsent={cookieConsent}
          onSaveCookieConsent={handleUpdateCookieConsent}
          onOpenCookieModal={() => setCookieModalOpen(true)}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/auth') {
      if (session && configLoaded) {
        if (configError) {
          return (
            <ErrorView
              variant="sync_failure"
              isAuthenticated
              onNavigate={navigate}
              onRetry={() => loadConfigAndPrefs(session.user.id)}
            />
          );
        }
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
          <div className="min-h-screen bg-[#F6F7FA] flex items-center justify-center text-xs text-[#5E657A]">
            Checking session...
          </div>
        );
      }
      if (!session) {
        return <AuthPage onNavigate={navigate} />;
      }
      if (!configLoaded) {
        return (
          <div className="min-h-screen bg-[#DEE3FF] flex items-center justify-center text-xs text-[#5E657A]">
            Loading encrypted vault configuration...
          </div>
        );
      }
      if (configError) {
        return (
          <ErrorView
            variant={isOffline ? 'offline' : 'sync_failure'}
            isAuthenticated
            onNavigate={navigate}
            onRetry={() => loadConfigAndPrefs(session.user.id)}
          />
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

      if ((syncStatus === 'error' || syncStatus === 'offline') && items.length === 0) {
        return (
          <ErrorView
            variant={syncStatus === 'offline' ? 'offline' : 'sync_failure'}
            isAuthenticated
            onNavigate={navigate}
            onRetry={() => loadAndDecryptVault(vek, session.user.id)}
          />
        );
      }

      return (
        <div className="h-screen overflow-hidden">
          <VaultDashboard
            userId={session.user.id}
            config={vaultConfig}
            items={items}
            collections={collections}
            preferences={preferences}
            syncStatus={syncStatus}
            userDisplay={userDisplay}
            initialSection={
              pathname === '/settings'
                ? 'settings'
                : searchParams.get('view') === 'generator'
                  ? 'generator'
                  : 'all'
            }
            onSaveItem={handleSaveItem}
            onDeleteItemPermanently={handleDeletePermanently}
            onCreateCollection={handleCreateCollection}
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
            onLockVault={clearMemoryVault}
            onRetrySync={() => loadAndDecryptVault(vek, session.user.id)}
          />
        </div>
      );
    }

    if (pathname === '/not-found') {
      return (
        <ErrorView
          variant="not_found"
          isAuthenticated={Boolean(session)}
          onNavigate={navigate}
        />
      );
    }

    const autostartDemo = new URLSearchParams(search).get('autostart') === '1';

    return (
      <LandingPage
        onNavigate={navigate}
        onOpenCookiePreferences={() => setCookieModalOpen(true)}
        isAuthenticated={Boolean(session)}
        autostartDemo={autostartDemo}
      />
    );
  };

  return (
    <>
      <SeoHeadSync pathname={pathname} />
      <AnimatePresence mode="wait">
        <motion.div
          key={pathname}
          initial={reduceMotion ? false : { opacity: 0.92 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0.96 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Suspense fallback={<RouteLoadingFallback />}>{renderRouteContent()}</Suspense>
        </motion.div>
      </AnimatePresence>

      <CookieNoticeBanner
        consent={cookieConsent}
        onAcceptAll={() => handleUpdateCookieConsent(true)}
        onRejectOptional={() => handleUpdateCookieConsent(false)}
        onOpenPreferences={() => setCookieModalOpen(true)}
      />

      <CookiePreferencesModal
        open={cookieModalOpen}
        consent={cookieConsent}
        onClose={() => setCookieModalOpen(false)}
        onSave={handleUpdateCookieConsent}
        onNavigateCookies={() => navigate('/cookies')}
      />
    </>
  );
}

export default function App() {
  return (
    <LokErrorBoundary>
      <ThemeProvider>
        <LokApplicationShell />
      </ThemeProvider>
    </LokErrorBoundary>
  );
}
