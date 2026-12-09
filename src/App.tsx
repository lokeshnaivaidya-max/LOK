import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Session } from '@supabase/supabase-js';
import type {
  CustomCollection,
  SecurityEventRecord,
  SyncStatus,
  UserPreferences,
  UserSessionRecord,
  VaultConfigRecord,
  VaultItem,
} from './types/vault';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase/client';
import {
  DEFAULT_USER_PREFERENCES,
  deleteEncryptedItemPermanently,
  fetchEncryptedCollections,
  fetchEncryptedItems,
  fetchSecurityEvents,
  fetchUserPreferences,
  fetchUserSessions,
  fetchVaultConfig,
  syncEncryptedItem,
  upsertEncryptedCollection,
} from './lib/supabase/vaultSync';
import {
  broadcastVaultSecurityEvent,
  computeClientSessionKeyHash,
  dispatchClientSecurityEmail,
  isCurrentSessionRevoked,
  registerOrTouchCurrentSession,
  subscribeVaultSecurityBroadcast,
} from './lib/supabase/sessionManager';
import type { SettingsFactorItem } from './components/vault/SettingsPage';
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
const MfaChallengePage = lazy(() =>
  import('./components/auth/MfaChallengePage').then((m) => ({ default: m.MfaChallengePage }))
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
const BrandAuditPage = import.meta.env.DEV
  ? lazy(() =>
      import('./components/dev/BrandAuditPage').then((m) => ({ default: m.BrandAuditPage }))
    )
  : null;

const RouteLoadingFallback = () => (
  <div className="min-h-screen bg-[#F6F7FA] dark:bg-[#060606] flex items-center justify-center text-xs text-[#5E657A] dark:text-[#A1A1AA]">
    Loading LOK...
  </div>
);

function LokApplicationShell() {
  const { pathname, search, navigate } = useRouter();
  const reduceMotion = useReducedMotion();
  const configured = isSupabaseConfigured();
  const tabIdRef = useRef<string>(
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : String(Math.random())
  );

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!configured);
  const [vaultConfig, setVaultConfig] = useState<VaultConfigRecord | null>(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [configError, setConfigError] = useState(false);

  // MFA + Session & Security Activity state
  const [mfaChecked, setMfaChecked] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaFactors, setMfaFactors] = useState<SettingsFactorItem[]>([]);
  const [sessions, setSessions] = useState<UserSessionRecord[]>([]);
  const [currentSessionKeyHash, setCurrentSessionKeyHash] = useState('');
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);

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
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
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
        setMfaChecked(false);
        setMfaRequired(false);
        setMfaFactors([]);
        setSessions([]);
        setCurrentSessionKeyHash('');
        setSecurityEvents([]);
      }
    });

    return () => subscription.unsubscribe();
  }, [clearMemoryVault]);

  const handleSignOut = useCallback(async () => {
    broadcastVaultSecurityEvent('signout', tabIdRef.current);
    clearMemoryVault();
    setVaultConfig(null);
    setSessions([]);
    setSecurityEvents([]);
    setCurrentSessionKeyHash('');
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    navigate('/');
  }, [clearMemoryVault, navigate]);

  const handleLockVault = useCallback(() => {
    clearMemoryVault();
    broadcastVaultSecurityEvent('lock', tabIdRef.current);
  }, [clearMemoryVault]);

  const refreshSecurityAndMfa = useCallback(
    async (activeSession: Session): Promise<void> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setMfaChecked(true);
        setMfaRequired(false);
        return;
      }

      try {
        const [{ data: aalData }, { data: factorData }] = await Promise.all([
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          supabase.auth.mfa.listFactors(),
        ]);

        const verifiedFactors: SettingsFactorItem[] = (factorData?.totp ?? [])
          .filter((f) => f.status === 'verified')
          .map((f) => ({
            id: f.id,
            friendlyName: f.friendly_name ?? undefined,
            createdAt: f.created_at,
          }));

        setMfaFactors(verifiedFactors);
        const needsAal2 = verifiedFactors.length > 0 && aalData?.currentLevel !== 'aal2';
        setMfaRequired(needsAal2);
        setMfaChecked(true);

        if (needsAal2) return;

        const keyHash = await computeClientSessionKeyHash(activeSession);
        setCurrentSessionKeyHash(keyHash);

        const regResult = await registerOrTouchCurrentSession(activeSession);
        if (regResult.isNewSession) {
          await dispatchClientSecurityEmail(activeSession.access_token, {
            template: 'new_device',
            deviceSummary: regResult.deviceSummary,
            dedupKey: `newdev:${regResult.sessionKeyHash}`,
          });
        }

        const [sessList, eventList] = await Promise.all([
          fetchUserSessions(activeSession.user.id, regResult.sessionKeyHash),
          fetchSecurityEvents(activeSession.user.id),
        ]);
        setSessions(sessList);
        setSecurityEvents(eventList);
      } catch (err) {
        setMfaChecked(true);
        if (err instanceof Error && err.message === 'SESSION_REVOKED') {
          await handleSignOut();
        }
      }
    },
    [handleSignOut]
  );

  // Cross-tab lock and sign-out propagation
  useEffect(() => {
    return subscribeVaultSecurityBroadcast(tabIdRef.current, (action) => {
      clearMemoryVault();
      if (action === 'signout') {
        setVaultConfig(null);
        setSession(null);
        navigate('/', true);
      }
    });
  }, [clearMemoryVault, navigate]);

  const loadConfigAndPrefs = useCallback(
    async (userId: string) => {
      setConfigLoaded(false);
      setConfigError(false);
      try {
        const [cfg, prefs] = await Promise.all([
          fetchVaultConfig(userId),
          fetchUserPreferences(userId),
        ]);
        setVaultConfig(cfg);
        setPreferences(prefs);
        setConfigLoaded(true);
      } catch {
        if (currentSessionKeyHash) {
          const revoked = await isCurrentSessionRevoked(userId, currentSessionKeyHash);
          if (revoked) {
            await handleSignOut();
            return;
          }
        }
        setConfigError(true);
        setConfigLoaded(true);
      }
    },
    [currentSessionKeyHash, handleSignOut]
  );

  // Fetch MFA assurance, session state, vault config, and preferences when authenticated
  useEffect(() => {
    if (!session) return;
    let active = true;
    setConfigLoaded(false);
    setConfigError(false);
    setMfaChecked(false);

    refreshSecurityAndMfa(session).then(() => {
      if (!active) return;
      Promise.all([fetchVaultConfig(session.user.id), fetchUserPreferences(session.user.id)])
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
    });

    return () => {
      active = false;
    };
  }, [session, refreshSecurityAndMfa]);

  // Verify active session has not been remotely revoked on focus, visibility change, or route navigation
  useEffect(() => {
    if (!session || !currentSessionKeyHash) return;

    const verifyNotRevoked = async () => {
      if (document.visibilityState === 'hidden') return;
      const revoked = await isCurrentSessionRevoked(session.user.id, currentSessionKeyHash);
      if (revoked) {
        await handleSignOut();
      }
    };

    verifyNotRevoked();
    window.addEventListener('focus', verifyNotRevoked);
    document.addEventListener('visibilitychange', verifyNotRevoked);
    return () => {
      window.removeEventListener('focus', verifyNotRevoked);
      document.removeEventListener('visibilitychange', verifyNotRevoked);
    };
  }, [session, currentSessionKeyHash, pathname, handleSignOut]);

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
    if (import.meta.env.DEV && pathname === '/__dev/brand-audit' && BrandAuditPage) {
      return <BrandAuditPage />;
    }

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
      if (session) {
        if (!mfaChecked || !configLoaded) {
          return (
            <div className="min-h-screen bg-[#DEE3FF] dark:bg-[#131620] flex items-center justify-center text-xs text-[#5E657A] dark:text-[#A1A1AA]">
              Checking security session...
            </div>
          );
        }
        if (mfaRequired) {
          return (
            <MfaChallengePage
              userName={userDisplay.name}
              userEmail={userDisplay.email}
              factors={mfaFactors}
              onVerified={async () => {
                await refreshSecurityAndMfa(session);
                await loadConfigAndPrefs(session.user.id);
              }}
              onSignOut={handleSignOut}
            />
          );
        }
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
            onUnlock={(unlockedKey, updatedCfg) => {
              if (updatedCfg) setVaultConfig(updatedCfg);
              setVek(unlockedKey);
              loadAndDecryptVault(unlockedKey, session.user.id);
              refreshSecurityAndMfa(session);
              navigate('/vault', true);
            }}
            onVaultReset={() => {
              clearMemoryVault();
              setVaultConfig(null);
              navigate('/onboarding', true);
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
              refreshSecurityAndMfa(session);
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
      if (!mfaChecked) return null;
      if (mfaRequired) {
        return (
          <MfaChallengePage
            userName={userDisplay.name}
            userEmail={userDisplay.email}
            factors={mfaFactors}
            onVerified={async () => {
              await refreshSecurityAndMfa(session);
              await loadConfigAndPrefs(session.user.id);
            }}
            onSignOut={handleSignOut}
          />
        );
      }
      return (
        <OnboardingPage
          userId={session.user.id}
          userName={userDisplay.name}
          userEmail={userDisplay.email}
          onComplete={(cfg, unlockedKey) => {
            setVaultConfig(cfg);
            setVek(unlockedKey);
            refreshSecurityAndMfa(session);
            navigate('/vault', true);
          }}
          onSignOut={handleSignOut}
        />
      );
    }

    if (pathname === '/vault' || pathname === '/settings') {
      if (!authReady) {
        return (
          <div className="min-h-screen bg-[#F6F7FA] dark:bg-[#060606] flex items-center justify-center text-xs text-[#5E657A] dark:text-[#A1A1AA]">
            Checking session...
          </div>
        );
      }
      if (!session) {
        return <AuthPage onNavigate={navigate} />;
      }
      if (!mfaChecked) {
        return (
          <div className="min-h-screen bg-[#DEE3FF] dark:bg-[#131620] flex items-center justify-center text-xs text-[#5E657A] dark:text-[#A1A1AA]">
            Verifying authentication status...
          </div>
        );
      }
      if (mfaRequired) {
        return (
          <MfaChallengePage
            userName={userDisplay.name}
            userEmail={userDisplay.email}
            factors={mfaFactors}
            onVerified={async () => {
              await refreshSecurityAndMfa(session);
              await loadConfigAndPrefs(session.user.id);
            }}
            onSignOut={handleSignOut}
          />
        );
      }
      if (!configLoaded) {
        return (
          <div className="min-h-screen bg-[#DEE3FF] dark:bg-[#131620] flex items-center justify-center text-xs text-[#5E657A] dark:text-[#A1A1AA]">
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
              refreshSecurityAndMfa(session);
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
            onUnlock={(unlockedKey, updatedCfg) => {
              if (updatedCfg) setVaultConfig(updatedCfg);
              setVek(unlockedKey);
              loadAndDecryptVault(unlockedKey, session.user.id);
              refreshSecurityAndMfa(session);
            }}
            onVaultReset={() => {
              clearMemoryVault();
              setVaultConfig(null);
              navigate('/onboarding', true);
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
            sessions={sessions}
            currentSessionKeyHash={currentSessionKeyHash}
            securityEvents={securityEvents}
            mfaFactors={mfaFactors}
            onRefreshSecurityState={async () => {
              await refreshSecurityAndMfa(session);
            }}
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
            onAccountDeleted={() => {
              clearMemoryVault();
              setVaultConfig(null);
              setSession(null);
              navigate('/', true);
            }}
            onSignOut={handleSignOut}
            onLockVault={handleLockVault}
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
      <SeoHeadSync pathname={pathname === '/__dev/brand-audit' ? '/not-found' : pathname} />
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
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
          <defs>
            <filter
              id="liq-goo"
              x="-50%"
              y="-50%"
              width="200%"
              height="200%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation={7} result="smear" />
              <feColorMatrix
                in="smear"
                type="matrix"
                values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -10"
              />
            </filter>
          </defs>
        </svg>
        <LokApplicationShell />
      </ThemeProvider>
    </LokErrorBoundary>
  );
}
