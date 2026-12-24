import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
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
import { hasStoredSupabaseSession, isSupabaseConfigured } from './lib/supabase/config';
import type { SettingsFactorItem } from './components/vault/SettingsPage';
import {
  readCookieConsent,
  saveCookieConsent,
  type CookieConsentSelection,
  type CookieConsentState,
} from './lib/privacy/cookieConsent';
import { syncPublicAnalytics } from './lib/privacy/analytics';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { KeyboardShortcutProvider } from './hooks/useKeyboardShortcuts';
import {
  classifyAuthSessionTransition,
  clearSafeNavigationState,
  hasInactivityLockExpired,
  readSafeNavigationState,
  saveSafeNavigationState,
} from './lib/security/sessionLifecycle';
import { useRouter } from './hooks/useRouter';
import { LokBrandLogo } from './components/branding/LokBrandMark';
import { LandingPage } from './components/landing/LandingPage';
import { LokErrorBoundary } from './components/errors/LokErrorBoundary';
import { SeoHeadSync } from './components/seo/SeoHeadSync';
import type { LegalPageKind } from './components/legal/LegalPages';
import { CookieNoticeBanner } from './components/privacy/CookieNoticeBanner';

const ErrorView = lazy(() =>
  import('./components/errors/ErrorPage').then((m) => ({ default: m.ErrorView }))
);
const LegalPageView = lazy(() =>
  import('./components/legal/LegalPages').then((m) => ({ default: m.LegalPageView }))
);
const HelpPage = lazy(() =>
  import('./components/help/HelpPage').then((m) => ({ default: m.HelpPage }))
);
const CookiePreferencesModal = lazy(() =>
  import('./components/privacy/CookiePreferences').then((m) => ({
    default: m.CookiePreferencesModal,
  }))
);
const KeyboardShortcutsDialog = lazy(() =>
  import('./components/vault/KeyboardShortcutsDialog').then((m) => ({
    default: m.KeyboardShortcutsDialog,
  }))
);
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
const PublicGeneratorPage = lazy(() => import('./components/vault/PublicGeneratorPage').then(m => ({ default: m.PublicGeneratorPage })));
const VaultDashboard = lazy(() =>
  import('./components/vault/VaultDashboard').then((m) => ({ default: m.VaultDashboard }))
);

const INITIAL_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  autoLockMinutes: 10,
  revealDurationSeconds: 20,
  clipboardClearSeconds: 30,
  passwordHistoryEnabled: true,
  passwordHistoryLimit: 5,
  emailSecurityAlerts: true,
  emailNewDeviceAlerts: true,
};

let clientRuntimePromise: Promise<typeof import('./lib/supabase/client')> | null = null;
function loadClientRuntime() {
  if (!clientRuntimePromise) {
    clientRuntimePromise = import('./lib/supabase/client');
  }
  return clientRuntimePromise;
}

let syncRuntimePromise: Promise<
  [
    typeof import('./lib/supabase/vaultSync'),
    typeof import('./lib/supabase/sessionManager'),
    typeof import('./lib/crypto/vaultCrypto'),
  ]
> | null = null;
function loadSyncRuntime() {
  if (!syncRuntimePromise) {
    syncRuntimePromise = Promise.all([
      import('./lib/supabase/vaultSync'),
      import('./lib/supabase/sessionManager'),
      import('./lib/crypto/vaultCrypto'),
    ]);
  }
  return syncRuntimePromise;
}

function VaultBootScreen({ message }: { message: string }) {
  return <div className="lok-boot min-h-screen grid place-items-center bg-white dark:bg-[#050505] text-[#090909] dark:text-white" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-5 px-6">
      <LokBrandLogo size="lg" />
      <div className="h-px w-32 bg-current/15 overflow-hidden"><div className="h-full w-1/2 bg-current motion-safe:animate-pulse mx-auto" /></div>
      <p className="text-sm opacity-70">{message}…</p>
    </div>
  </div>;
}

function LokApplicationShell({
  onOpenShortcuts,
}: {
  onOpenShortcuts: () => void;
}) {
  const { pathname, search, navigate } = useRouter();
  const reduceMotion = useReducedMotion();
  const configured = isSupabaseConfigured();
  const searchParams = new URLSearchParams(search);
  const hasRootOAuthCallback =
    pathname === '/' &&
    (searchParams.has('code') || searchParams.has('error_description'));
  const isPrivateOrAuthRoute =
    pathname === '/auth' ||
    pathname === '/auth/callback' ||
    pathname === '/onboarding' ||
    pathname === '/vault' ||
    pathname === '/settings' ||
    hasRootOAuthCallback;
  const shouldInitAuth = pathname !== '/generator' && configured && (isPrivateOrAuthRoute || hasStoredSupabaseSession());

  const tabIdRef = useRef<string>(
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : String(Math.random())
  );

  useEffect(() => {
    if (pathname === '/vault' || pathname === '/settings') {
      void import('./components/vault/VaultUnlockPage').catch(() => {});
    }
  }, [pathname]);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !shouldInitAuth);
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
  const activityRequest = useRef(0);

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Privacy & browser storage consent
  const [cookieConsent, setCookieConsent] = useState<CookieConsentState>(() =>
    readCookieConsent()
  );
  const [cookieModalOpen, setCookieModalOpen] = useState(false);
  const [cookieModalLoaded, setCookieModalLoaded] = useState(false);

  const openCookieModal = useCallback(() => {
    setCookieModalLoaded(true);
    setCookieModalOpen(true);
  }, []);

  // Strictly in-memory only — never stored in localStorage/sessionStorage
  const [vek, setVek] = useState<CryptoKey | null>(null);
  const vekRef = useRef<CryptoKey | null>(null);
  vekRef.current = vek;
  const [items, setItems] = useState<VaultItem[]>([]);
  const [collections, setCollections] = useState<CustomCollection[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(INITIAL_USER_PREFERENCES);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');

  const vaultLoadIdRef = useRef(0);
  const encryptedPrefetchRef = useRef<{
    userId: string; started: number;
    promise: Promise<[import('./types/vault').EncryptedVaultRecord[], import('./types/vault').EncryptedCollectionRecord[]]>;
  } | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const initializedUserIdRef = useRef<string | null>(null);
  const currentSessionKeyHashRef = useRef<string>('');
  const mfaCheckedRef = useRef<boolean>(false);
  const configLoadedRef = useRef<boolean>(false);
  const lastRevocationCheckAtRef = useRef<number>(0);
  const revocationCheckInFlightRef = useRef<Promise<void> | null>(null);
  const lastActivityAtRef = useRef<number | null>(null);
  const authSubscriptionRef = useRef<{ unsubscribe: () => void } | null>(null);
  const hasCompletedInitialMountRef = useRef<boolean>(false);

  useEffect(() => {
    hasCompletedInitialMountRef.current = true;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    syncPublicAnalytics({
      pathname,
      search,
      hash: window.location.hash,
      analyticsConsent: cookieConsent.categories.analytics && !shouldInitAuth && !isPrivateOrAuthRoute,
      pageTitle: typeof document !== 'undefined' ? document.title : 'LOK',
    });
  }, [pathname, search, cookieConsent.categories.analytics, shouldInitAuth, isPrivateOrAuthRoute]);

  sessionRef.current = session;
  currentSessionKeyHashRef.current = currentSessionKeyHash;
  mfaCheckedRef.current = mfaChecked;
  configLoadedRef.current = configLoaded;

  const sessionUserId = session?.user.id ?? null;

  // Recover missed onboarding mail only for an authenticated, configured vault.
  // The backend claims delivery atomically and checks prior sends.
  useEffect(() => {
    if (!sessionUserId || vaultConfig?.userId !== sessionUserId || !mfaChecked || mfaRequired) return;
    let active = true;
    void loadSyncRuntime().then(([, { maybeDispatchWelcomeEmail }]) => {
      const current = sessionRef.current;
      if (active && current?.user.id === sessionUserId) maybeDispatchWelcomeEmail(current);
    }).catch(() => {
      // Notification failures must never interrupt vault access.
    });
    return () => { active = false; };
  }, [sessionUserId, vaultConfig?.userId, mfaChecked, mfaRequired]);

  const clearMemoryVault = useCallback(() => {
    vaultLoadIdRef.current += 1;
    encryptedPrefetchRef.current = null;
    setSyncStatus('idle');
    vekRef.current = null;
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

  useEffect(() => {
    return () => {
      authSubscriptionRef.current?.unsubscribe();
      authSubscriptionRef.current = null;
    };
  }, []);

  // Lazily initialize authentication runtime only for private/auth routes or returning signed-in visitors
  useEffect(() => {
    if (!shouldInitAuth) {
      setAuthReady(true);
      return;
    }
    if (authSubscriptionRef.current) {
      return;
    }

    let cancelled = false;
    setAuthReady(false);

    loadClientRuntime().then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const supabase = getSupabaseClient();
      if (!supabase) {
        setAuthReady(true);
        return;
      }

      let authEventReceived = false;
      supabase.auth.getSession().then(({ data }) => {
        if (cancelled || authEventReceived) return;
        const nextSession = data.session ?? null;
        sessionRef.current = nextSession;
        setSession(nextSession);
        setAuthReady(true);
      }).catch(() => { if (!cancelled && !authEventReceived) setAuthReady(true); });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        authEventReceived = true;
        const previousUserId = sessionRef.current?.user.id;
        const transition = classifyAuthSessionTransition(
          initializedUserIdRef.current,
          nextSession
        );
        sessionRef.current = nextSession;
        setSession(nextSession);
        setAuthReady(true);

        if (transition === 'signout' || (previousUserId && nextSession?.user.id !== previousUserId)) {
          initializedUserIdRef.current = null;
          clearMemoryVault();
          clearSafeNavigationState();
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

      authSubscriptionRef.current = subscription;
    });

    return () => {
      cancelled = true;
    };
  }, [shouldInitAuth, clearMemoryVault]);

  const handleSignOut = useCallback(async () => {
    initializedUserIdRef.current = null;
    clearMemoryVault();
    clearSafeNavigationState();
    setVaultConfig(null);
    setSessions([]);
    setSecurityEvents([]);
    setCurrentSessionKeyHash('');
    const [{ getSupabaseClient }, [, { broadcastVaultSecurityEvent }]] = await Promise.all([
      loadClientRuntime(),
      loadSyncRuntime(),
    ]);
    broadcastVaultSecurityEvent('signout', tabIdRef.current);
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    navigate('/');
  }, [clearMemoryVault, navigate]);

  const handleLockVault = useCallback(() => {
    clearMemoryVault();
    void loadSyncRuntime().then(([, { broadcastVaultSecurityEvent }]) => {
      broadcastVaultSecurityEvent('lock', tabIdRef.current);
    });
  }, [clearMemoryVault]);

  const refreshSecurityAndMfa = useCallback(
    async (activeSession: Session, opts?: { silent?: boolean; includeConfig?: boolean }): Promise<boolean> => {
      const silent = Boolean(opts?.silent);
      try {
        const [
          { fetchSecurityEvents, fetchUserSessions },
          { fetchVaultBootstrap, maybeDispatchBrowserNotification, registerOrTouchCurrentSession },
        ] = await loadSyncRuntime();
        // One bounded, authenticated startup request checks Auth, session revocation,
        // and database MFA, plus encrypted configuration/preferences when required.
        const snapshot = await fetchVaultBootstrap(activeSession, Boolean(opts?.includeConfig));
        if (sessionRef.current?.user.id !== activeSession.user.id) return false;
        setMfaFactors(snapshot.factors);
        setMfaRequired(snapshot.mfaRequired);
        if (snapshot.mfaRequired) {
          setMfaChecked(true);
          if (opts?.includeConfig) setConfigLoaded(true);
          return false;
        }
        const regResult = await registerOrTouchCurrentSession(snapshot.session, snapshot.prepared);
        if (sessionRef.current?.user.id !== activeSession.user.id) return false;
        if (opts?.includeConfig) {
          setVaultConfig(snapshot.config);
          setPreferences(snapshot.preferences);
          setConfigError(false);
          setConfigLoaded(true);
        }
        currentSessionKeyHashRef.current = regResult.sessionKeyHash;
        setCurrentSessionKeyHash(regResult.sessionKeyHash);
        setMfaChecked(true);
        if (regResult.isNewSession) {
          void maybeDispatchBrowserNotification(snapshot.session, regResult.deviceSummary, regResult.sessionKeyHash);
        }
        lastRevocationCheckAtRef.current = Date.now();

        // Session history is secondary to vault startup. Keep MFA and revocation checks awaited.
        const activityVersion = ++activityRequest.current;
        void Promise.all([
          fetchUserSessions(activeSession.user.id, regResult.sessionKeyHash),
          fetchSecurityEvents(activeSession.user.id),
        ]).then(([sessList, eventList]) => {
          if (sessionRef.current?.user.id !== activeSession.user.id ||
              currentSessionKeyHashRef.current !== regResult.sessionKeyHash) return;
          setSessions(sessList);
          if (activityVersion === activityRequest.current) setSecurityEvents(eventList);
        }).catch(() => {
          // History can refresh on the next sync.
        });
        return true;
      } catch (err) {
        if (!silent) {
          setMfaChecked(false);
          setConfigError(true);
          setConfigLoaded(true);
        }
        if (err instanceof Error && err.message === 'SESSION_REVOKED') {
          await handleSignOut();
        }
        return false;
      }
    },
    [handleSignOut]
  );

  // Cross-tab lock and sign-out propagation
  useEffect(() => {
    if (!sessionUserId) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    loadSyncRuntime().then(([, { subscribeVaultSecurityBroadcast }]) => {
      if (!active) return;
      unsubscribe = subscribeVaultSecurityBroadcast(tabIdRef.current, (action) => {
        clearMemoryVault();
        if (action === 'signout') {
          initializedUserIdRef.current = null;
          clearSafeNavigationState();
          setVaultConfig(null);
          setSession(null);
          navigate('/', true);
        }
      });
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [sessionUserId, clearMemoryVault, navigate]);

  const loadConfigAndPrefs = useCallback(
    async (userId: string) => {
      setConfigLoaded(false);
      setConfigError(false);
      const [{ fetchVaultConfig, fetchUserPreferences }, { isCurrentSessionRevoked }] =
        await loadSyncRuntime();
      try {
        const [cfg, prefs] = await Promise.all([
          fetchVaultConfig(userId),
          fetchUserPreferences(userId),
        ]);
        setVaultConfig(cfg);
        setPreferences(prefs);
        setConfigLoaded(true);
      } catch {
        const keyHash = currentSessionKeyHashRef.current;
        if (keyHash) {
          const revoked = await isCurrentSessionRevoked(userId, keyHash);
          if (revoked) {
            await handleSignOut();
            return;
          }
        }
        setConfigError(true);
        setConfigLoaded(true);
      }
    },
    [handleSignOut]
  );

  // Fetch MFA assurance, session state, vault config, and preferences once per authenticated user.
  // Keying on sessionUserId (not the mutable Session object) prevents token refreshes on tab focus
  // from resetting configLoaded/mfaChecked and unmounting active vault or form views.
  useEffect(() => {
    const activeSession = sessionRef.current;
    if (!sessionUserId || !activeSession) return;

    const alreadyInitializedSameUser =
      initializedUserIdRef.current === sessionUserId &&
      mfaCheckedRef.current &&
      configLoadedRef.current;
    if (alreadyInitializedSameUser) return;

    if (initializedUserIdRef.current && initializedUserIdRef.current !== sessionUserId) {
      clearMemoryVault();
    }
    initializedUserIdRef.current = sessionUserId;

    setConfigLoaded(false);
    setConfigError(false);
    setMfaChecked(false);
    void refreshSecurityAndMfa(activeSession, { includeConfig: true });
  }, [sessionUserId, refreshSecurityAndMfa, clearMemoryVault]);

  // Silently verify active session has not been remotely revoked and MFA assurance remains valid
  // when returning to the tab, without unmounting or resetting current UI state.
  useEffect(() => {
    if (!sessionUserId || !currentSessionKeyHash) return;

    const verifySilentlyOnResume = async (force = false) => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (!force && now - lastRevocationCheckAtRef.current < 2500) return;
      if (revocationCheckInFlightRef.current) {
        await revocationCheckInFlightRef.current;
        return;
      }

      lastRevocationCheckAtRef.current = now;
      const run = (async () => {
        const activeSession = sessionRef.current;
        if (activeSession && activeSession.user.id === sessionUserId) {
          await refreshSecurityAndMfa(activeSession, { silent: true });
        }
      })().finally(() => {
        revocationCheckInFlightRef.current = null;
      });

      revocationCheckInFlightRef.current = run;
      await run;
    };

    // The startup check has just verified this session. Recheck on actual resume.
    const onFocusOrVisible = () => {
      void verifySilentlyOnResume(false);
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [sessionUserId, currentSessionKeyHash, handleSignOut, refreshSecurityAndMfa]);

  // Persist strictly safe navigation context (route & scrollY on public routes) in case a browser
  // genuinely discards this tab from memory, and restore public scroll only after genuine discard.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isVaultRoute = pathname === '/vault' || pathname === '/settings';

    if (!isVaultRoute && (document as { wasDiscarded?: boolean }).wasDiscarded) {
      const saved = readSafeNavigationState(pathname);
      if (saved?.scrollY && saved.scrollY > 0) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: saved.scrollY, behavior: 'instant' as ScrollBehavior });
        });
      }
    }

    const persistSafePosition = () => {
      saveSafeNavigationState({
        pathname,
        scrollY: isVaultRoute ? undefined : window.scrollY,
      });
    };

    const onVisibilityHide = () => {
      if (document.visibilityState === 'hidden') {
        persistSafePosition();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityHide);
    window.addEventListener('pagehide', persistSafePosition);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityHide);
      window.removeEventListener('pagehide', persistSafePosition);
    };
  }, [pathname]);

  // Prefetch only encrypted records after the verified session is ready.
  // Passphrase entry overlaps the network requests. No plaintext or keys are cached.
  useEffect(() => {
    if (!sessionUserId || !mfaChecked || mfaRequired || configError || vaultConfig?.userId !== sessionUserId ||
        vek || (pathname !== '/vault' && pathname !== '/auth' && pathname !== '/settings')) return;
    const entry = {
      userId: sessionUserId, started: Date.now(),
      promise: loadSyncRuntime().then(([{ fetchEncryptedItems, fetchEncryptedCollections }]) =>
        Promise.all([fetchEncryptedItems(sessionUserId), fetchEncryptedCollections(sessionUserId)])),
    };
    encryptedPrefetchRef.current = entry;
    void entry.promise.catch(() => {
      if (encryptedPrefetchRef.current === entry) encryptedPrefetchRef.current = null;
    });
    return () => {
      if (encryptedPrefetchRef.current === entry) encryptedPrefetchRef.current = null;
    };
  }, [sessionUserId, mfaChecked, mfaRequired, configError, vaultConfig, vek, pathname]);

  // Load and decrypt items into memory when vault key is unlocked
  const loadAndDecryptVault = useCallback(
    async (activeKey: CryptoKey, userId: string) => {
      const loadId = ++vaultLoadIdRef.current;
      setSyncStatus('syncing');
      const prefetched = encryptedPrefetchRef.current;
      encryptedPrefetchRef.current = null;
      try {
        const [
          { fetchEncryptedCollections, fetchEncryptedItems },
          ,
          { decryptVaultCollection, decryptVaultItem },
        ] = await loadSyncRuntime();
        const fetchFresh = () => Promise.all([fetchEncryptedItems(userId), fetchEncryptedCollections(userId)]);
        const [encItems, encCollections] = prefetched?.userId === userId && Date.now() - prefetched.started < 15_000
          ? await prefetched.promise.catch(fetchFresh)
          : await fetchFresh();
        const [decItems, decCols] = await Promise.all([
          Promise.all(encItems.map((rec) => decryptVaultItem(activeKey, rec))),
          Promise.all(encCollections.map((rec) => decryptVaultCollection(activeKey, rec))),
        ]);
        if (loadId !== vaultLoadIdRef.current || sessionRef.current?.user.id !== userId) return;
        setItems(decItems);
        setCollections(decCols);
        setSyncStatus('synced');
      } catch {
        if (loadId !== vaultLoadIdRef.current) return;
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    },
    []
  );

  // Wall-clock inactivity auto-lock (accurately enforces configured timeout across background tabs)
  const lockTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!vek) {
      lastActivityAtRef.current = null;
      return;
    }

    lastActivityAtRef.current = Date.now();
    const limitMs = Math.max(1, preferences.autoLockMinutes) * 60_000;

    const checkAndLockIfExpired = (): boolean => {
      if (hasInactivityLockExpired(lastActivityAtRef.current, preferences.autoLockMinutes)) {
        clearMemoryVault();
        return true;
      }
      return false;
    };

    const scheduleTimer = (delayMs: number) => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = window.setTimeout(() => {
        if (!checkAndLockIfExpired() && lastActivityAtRef.current !== null) {
          const remaining = Math.max(1000, limitMs - (Date.now() - lastActivityAtRef.current));
          scheduleTimer(remaining);
        }
      }, Math.max(1000, delayMs));
    };

    const handleUserActivity = () => {
      if (checkAndLockIfExpired()) return;
      lastActivityAtRef.current = Date.now();
      scheduleTimer(limitMs);
    };

    const handleResumeCheck = () => {
      if (document.visibilityState === 'hidden') return;
      if (checkAndLockIfExpired()) return;
      if (lastActivityAtRef.current !== null) {
        const remaining = Math.max(1000, limitMs - (Date.now() - lastActivityAtRef.current));
        scheduleTimer(remaining);
      }
    };

    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleResumeCheck);
    window.addEventListener('focus', handleResumeCheck);
    scheduleTimer(limitMs);

    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
      events.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      document.removeEventListener('visibilitychange', handleResumeCheck);
      window.removeEventListener('focus', handleResumeCheck);
    };
  }, [vek, preferences.autoLockMinutes, clearMemoryVault]);

  const handleSaveItem = async (item: VaultItem) => {
    if (!session || !vek) throw new Error('Unlock your vault first.');
    const isCurrent = () => vekRef.current === vek && sessionRef.current?.user.id === session.user.id;
    setSyncStatus('syncing');
    const existing = items.find((i) => i.id === item.id);
    const expectedRevision = existing ? existing.revision : 1;

    try {
      const [{ syncEncryptedItem }, , { encryptVaultItem }] = await loadSyncRuntime();
      const encrypted = await encryptVaultItem(vek, session.user.id, item);
      if (!isCurrent()) throw new Error('Vault locked before save.');
      const { revision, updatedAt } = await syncEncryptedItem(encrypted, expectedRevision);
      if (!isCurrent()) return;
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
      if (isCurrent()) setSyncStatus(
        err instanceof Error && err.name === 'SyncConflictError' ? 'conflict' : 'error'
      );
      throw err;
    }
  };

  // The companion reuses the unlocked vault; no extension-side key/session storage.
  const bridgeState = useRef({session, vek, items, preferences, syncStatus, mfaChecked, mfaRequired, configLoaded, configError, vaultConfig, handleSaveItem});
  bridgeState.current = {session, vek, items, preferences, syncStatus, mfaChecked, mfaRequired, configLoaded, configError, vaultConfig, handleSaveItem};
  useEffect(() => {
    const isCurrent = () => {
      const s = bridgeState.current;
      return !!s.session && !!s.vek && vekRef.current === s.vek &&
        sessionRef.current?.user.id === s.session.user.id && s.configLoaded && !s.configError &&
        s.vaultConfig?.userId === s.session.user.id && s.mfaChecked && !s.mfaRequired &&
        !hasInactivityLockExpired(lastActivityAtRef.current, s.preferences.autoLockMinutes);
    };
    if (window.location.origin !== 'https://lok-snowy.vercel.app' || !['/vault','/settings'].includes(pathname)) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void import('./lib/extension/vaultBridge').then(({installVaultBridge}) => {
      if (disposed) return;
      cleanup = installVaultBridge({
      isCurrent,
      verify: async () => {
        const start = bridgeState.current;
        if (!isCurrent() || !start.session || start.syncStatus !== 'synced') return false;
        const verified = await refreshSecurityAndMfa(start.session, {silent:true});
        return verified && isCurrent() && vekRef.current === start.vek &&
          sessionRef.current?.user.id === start.session.user.id && bridgeState.current.syncStatus === 'synced';
      },
      getItems: () => bridgeState.current.items,
      getPrefs: () => bridgeState.current.preferences,
      save: async item => {
        if (!isCurrent() || bridgeState.current.syncStatus !== 'synced') throw new Error('Vault unavailable.');
        await bridgeState.current.handleSaveItem(item);
      },
      lock: handleLockVault,
      });
    }).catch(() => {});
    return () => { disposed = true; cleanup?.(); };
  }, [pathname, refreshSecurityAndMfa, handleLockVault]);

  const handleDeletePermanently = async (itemId: string) => {
    if (!session || !vek || !items.some(item => item.id === itemId && item.trashedAt)) throw new Error('Only encrypted trash can be deleted permanently.');
    const isCurrent = () => vekRef.current === vek && sessionRef.current?.user.id === session.user.id;
    setSyncStatus('syncing');
    try {
      const [{ deleteEncryptedItemPermanently }] = await loadSyncRuntime();
      if (!isCurrent()) throw new Error('Vault locked before deletion.');
      await deleteEncryptedItemPermanently(session.user.id, itemId);
      if (!isCurrent()) return;
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      setSyncStatus('synced');
    } catch {
      if (isCurrent()) setSyncStatus('error');
      throw new Error('Unable to delete credential.');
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
    const [{ upsertEncryptedCollection }, , { encryptVaultCollection }] = await loadSyncRuntime();
    const encrypted = await encryptVaultCollection(vek, session.user.id, col);
    await upsertEncryptedCollection(encrypted);
    setCollections((prev) => [...prev, col]);
  };

  const handleImportItems = async (
    importedItems: VaultItem[],
    importedCols: CustomCollection[]
  ) => {
    if (!session || !vek) return;
    const [
      { syncEncryptedItem, upsertEncryptedCollection },
      ,
      { encryptVaultCollection, encryptVaultItem },
    ] = await loadSyncRuntime();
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

  const handleUpdateCookieConsent = (selection: CookieConsentSelection | boolean) => {
    setCookieConsent(saveCookieConsent(selection));
  };

  const userDisplay = {
    name:
      (session?.user.user_metadata?.full_name as string | undefined) ||
      (session?.user.user_metadata?.name as string | undefined) ||
      session?.user.email?.split('@')[0] ||
      'Vault Owner',
    email: session?.user.email,
    providerLabel: (session?.user.app_metadata?.provider as string | undefined) || 'Account',
  };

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

    if (pathname === '/generator') return <PublicGeneratorPage />;

    if (pathname === '/help') {
      return (
        <HelpPage
          isAuthenticated={Boolean(session)}
          onNavigate={navigate}
          onOpenCookiePreferences={openCookieModal}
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
      pathname === '/copyright' ||
      pathname === '/contact'
    ) {
      return (
        <LegalPageView
          kind={pathname.slice(1) as LegalPageKind}
          isAuthenticated={Boolean(session)}
          cookieConsent={cookieConsent}
          onSaveCookieConsent={handleUpdateCookieConsent}
          onOpenCookieModal={openCookieModal}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/auth') {
      if (!authReady) return <VaultBootScreen message="Restoring your session" />;
      if (session) {
        if (!mfaChecked && configError) return <ErrorView variant="sync_failure" isAuthenticated onNavigate={navigate} onRetry={async () => {
          setConfigError(false);
          await refreshSecurityAndMfa(session, { includeConfig: true });
        }} />;
        if (!mfaChecked || (!mfaRequired && !configLoaded)) {
          return (
            <VaultBootScreen message="Checking security session" />
          );
        }
        if (mfaRequired) {
          return (
            <MfaChallengePage
              userName={userDisplay.name}
              userEmail={userDisplay.email}
              factors={mfaFactors}
              onVerified={async () => {
                await refreshSecurityAndMfa(session, { includeConfig: true });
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
              if (updatedCfg) void refreshSecurityAndMfa(session);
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
      if (!authReady) return <VaultBootScreen message="Restoring your session" />;
      if (!session) return <AuthPage onNavigate={navigate} />;
      if (!mfaChecked && configError) return <ErrorView variant="sync_failure" isAuthenticated onNavigate={navigate} onRetry={async () => {
        setConfigError(false);
        await refreshSecurityAndMfa(session, { includeConfig: true });
      }} />;
      if (!mfaChecked) return <VaultBootScreen message="Verifying your session" />;
      if (mfaRequired) {
        return (
          <MfaChallengePage
            userName={userDisplay.name}
            userEmail={userDisplay.email}
            factors={mfaFactors}
            onVerified={async () => {
              await refreshSecurityAndMfa(session, { includeConfig: true });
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
          <VaultBootScreen message="Checking session" />
        );
      }
      if (!session) {
        return <AuthPage onNavigate={navigate} />;
      }
      if (!mfaChecked && configError) return <ErrorView variant="sync_failure" isAuthenticated onNavigate={navigate} onRetry={async () => {
        setConfigError(false);
        await refreshSecurityAndMfa(session, { includeConfig: true });
      }} />;
      if (!mfaChecked) {
        return (
          <VaultBootScreen message="Verifying your session" />
        );
      }
      if (mfaRequired) {
        return (
          <MfaChallengePage
            userName={userDisplay.name}
            userEmail={userDisplay.email}
            factors={mfaFactors}
            onVerified={async () => {
              await refreshSecurityAndMfa(session, { includeConfig: true });
            }}
            onSignOut={handleSignOut}
          />
        );
      }
      if (!configLoaded) {
        return (
          <VaultBootScreen message="Preparing your vault" />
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
              if (updatedCfg) void refreshSecurityAndMfa(session);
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
            onMarkSecurityEventsRead={async () => {
              ++activityRequest.current;
              const [{ markSecurityEventsRead, fetchSecurityEvents }] = await loadSyncRuntime();
              const ids = securityEvents.filter(event => !event.readAt).map(event => event.id);
              if (!ids.length) return;
              await markSecurityEventsRead();
              if (sessionRef.current?.user.id !== session.user.id) return;
              ++activityRequest.current;
              const now = new Date().toISOString();
              setSecurityEvents(prev => prev.map(event => ids.includes(event.id) ? { ...event, readAt: event.readAt || now } : event));
              const version = activityRequest.current;
              // Do not re-run MFA or session registration to refresh activity.
              void fetchSecurityEvents(session.user.id).then(events => {
                if (version === activityRequest.current && sessionRef.current?.user.id === session.user.id) setSecurityEvents(events);
              }).catch(() => {});
            }}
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
              clearSafeNavigationState();
              setVaultConfig(null);
              navigate('/onboarding', true);
            }}
            onAccountDeleted={() => {
              initializedUserIdRef.current = null;
              clearMemoryVault();
              clearSafeNavigationState();
              setVaultConfig(null);
              setSession(null);
              navigate('/', true);
            }}
            onSignOut={handleSignOut}
            onLockVault={handleLockVault}
            onRetrySync={() => loadAndDecryptVault(vek, session.user.id)}
            onOpenShortcuts={onOpenShortcuts}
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

    return (
      <LandingPage
        onNavigate={navigate}
        onOpenCookiePreferences={openCookieModal}
        isAuthenticated={Boolean(session) || (!authReady && hasStoredSupabaseSession())}
      />
    );
  };

  return (
    <>
      <SeoHeadSync pathname={pathname} />
      <AnimatePresence mode="wait">
        <motion.div
          key={pathname}
          initial={reduceMotion || !hasCompletedInitialMountRef.current ? false : { opacity: 0.96 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0.96 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
        >
          <Suspense fallback={isPrivateOrAuthRoute ? <VaultBootScreen message="Opening L.O.K" /> : null}>{renderRouteContent()}</Suspense>
        </motion.div>
      </AnimatePresence>

      <CookieNoticeBanner
        consent={cookieConsent}
        onAcceptAll={() => handleUpdateCookieConsent(true)}
        onRejectOptional={() => handleUpdateCookieConsent(false)}
        onOpenPreferences={openCookieModal}
      />

      {cookieModalLoaded && (
        <Suspense fallback={null}>
          <CookiePreferencesModal
            open={cookieModalOpen}
            consent={cookieConsent}
            onClose={() => setCookieModalOpen(false)}
            onSave={handleUpdateCookieConsent}
            onNavigateCookies={() => navigate('/cookies')}
          />
        </Suspense>
      )}
    </>
  );
}

function AppRuntimeWithShortcuts() {
  const { resolvedTheme, setPreference } = useTheme();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shortcutsLoaded, setShortcutsLoaded] = useState(false);

  const handleToggleTheme = useCallback(() => {
    setPreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setPreference]);

  const handleOpenShortcuts = useCallback(() => {
    setShortcutsLoaded(true);
    setShortcutsOpen(true);
  }, []);

  const handleToggleShortcuts = useCallback(() => {
    setShortcutsLoaded(true);
    setShortcutsOpen((v) => !v);
  }, []);

  return (
    <KeyboardShortcutProvider
      onToggleTheme={handleToggleTheme}
      onToggleHelp={handleToggleShortcuts}
    >
      <LokApplicationShell onOpenShortcuts={handleOpenShortcuts} />
      {shortcutsLoaded && (
        <Suspense fallback={null}>
          <KeyboardShortcutsDialog
            open={shortcutsOpen}
            onClose={() => setShortcutsOpen(false)}
          />
        </Suspense>
      )}
    </KeyboardShortcutProvider>
  );
}

export default function App() {
  return (
    <LokErrorBoundary>
      <ThemeProvider>
        <AppRuntimeWithShortcuts />
      </ThemeProvider>
    </LokErrorBoundary>
  );
}
