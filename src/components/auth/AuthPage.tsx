import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ArrowLeft, ArrowRight, ChevronDown, Fingerprint, Loader2 } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import type { OAuthProviderId } from '../../types/vault';
import {
  getSiteUrl,
  isSupabaseConfigured,
} from '../../lib/supabase/config';
import { accountPasskeyError, browserSupportsAccountPasskeys } from '../../lib/supabase/accountPasskeys';
import { canPersistOAuth } from '../../lib/supabase/oauthCallback';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { VaultArt } from '../vault/VaultArt';

interface AuthPageProps {
  onNavigate: (to: string) => void;
  onAuthenticated: (session: Session) => void;
}

const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

const GitHubLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z"
    />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate, onAuthenticated }) => {
  const configured = isSupabaseConfigured();
  const siteUrl = getSiteUrl();
  const [loadingProvider, setLoadingProvider] = useState<OAuthProviderId | 'passkey' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  const signingInRef = useRef(false);
  const passkeyAbortRef = useRef<AbortController | null>(null);
  const passkeySupported = browserSupportsAccountPasskeys();
  useEffect(() => () => passkeyAbortRef.current?.abort(), []);
  useEffect(() => {
    const resetAfterBack = (event: PageTransitionEvent) => {
      if (event.persisted) {
        signingInRef.current = false;
        setLoadingProvider(null);
      }
    };
    window.addEventListener('pageshow', resetAfterBack);
    return () => window.removeEventListener('pageshow', resetAfterBack);
  }, []);
  const handleOAuth = async (provider: OAuthProviderId) => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setError(null);
    setLoadingProvider(provider);
    try {
      // PKCE is origin-bound. Move to the configured sign-in origin BEFORE
      // initiating OAuth, rather than writing a verifier on a preview host.
      const callback = new URL('/auth/callback', siteUrl);
      if (callback.origin !== window.location.origin) {
        window.location.assign(new URL('/auth', callback.origin).href);
        return;
      }
      let storageAvailable = false;
      try { storageAvailable = canPersistOAuth(window.localStorage); } catch { /* blocked storage */ }
      if (!storageAvailable) {
        throw new Error('Browser storage is unavailable. Open L.O.K. directly in your usual browser and allow site storage before signing in.');
      }

      const { getSupabaseClient } = await import('../../lib/supabase/client');
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Sign-in is temporarily unavailable on this preview.');

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callback.href },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start sign-in.');
      setLoadingProvider(null);
      signingInRef.current = false;
    }
  };

  const handlePasskey = async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setLoadingProvider('passkey');
    setError(null);
    const controller = new AbortController();
    passkeyAbortRef.current = controller;
    try {
      const officialOrigin = new URL(siteUrl).origin;
      if (officialOrigin !== window.location.origin) {
        window.location.assign(new URL('/auth', officialOrigin).href);
        return;
      }
      let available = false;
      try { available = canPersistOAuth(window.localStorage); } catch { /* blocked storage */ }
      if (!available) {
        setError('Allow browser storage before signing in to L.O.K.');
        return;
      }
      if (!passkeySupported) {
        setError('Passkeys are unavailable in this browser. Continue with Google or GitHub instead.');
        return;
      }
      const { getSupabaseClient } = await import('../../lib/supabase/client');
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Sign-in unavailable');
      const { data, error: passkeyError } = await supabase.auth.signInWithPasskey({ options: { signal: controller.signal } });
      if (passkeyError || !data?.session) throw passkeyError ?? new Error('Missing session');
      // Both passkeys and OAuth use the existing MFA/session/vault unlock route.
      onAuthenticated(data.session);
    } catch (err) {
      if (!controller.signal.aborted) setError(accountPasskeyError(err, 'sign-in'));
    } finally {
      if (passkeyAbortRef.current === controller) {
        passkeyAbortRef.current = null;
        signingInRef.current = false;
        if (!controller.signal.aborted) setLoadingProvider(null);
      }
    }
  };

  const providers: Array<{ id: OAuthProviderId | 'passkey'; label: string; icon: React.ReactNode }> = [
    { id: 'google', label: 'Continue with Google', icon: <GoogleLogo /> },
    { id: 'github', label: 'Continue with GitHub', icon: <GitHubLogo /> },
    { id: 'passkey', label: 'Sign in with a passkey', icon: <Fingerprint className="h-[18px] w-[18px]" aria-hidden="true" /> },
  ];

  return (
    <div className="lok-access min-h-screen bg-[#FFFFFF] dark:bg-[#050505] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      {/* Minimal split-page header */}
      <header className="relative z-10 flex w-full items-center justify-between px-6 py-4 lg:px-10 bg-transparent lg:bg-gradient-to-r lg:from-[#EAEAEA] lg:dark:from-[#171717] lg:from-50% lg:to-[#FFFFFF] lg:dark:to-[#050505] lg:to-50%">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigate('/');
          }}
          className="cursor-pointer"
          aria-label="Back to L.O.K home"
        >
          <LokBrandLogo size="sm" surface="light" />
        </a>
        <div className="flex items-center gap-4 shrink-0">
          <ThemeToggle monochrome />
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to L.O.K</span>
          </a>
        </div>
      </header>

      {/* Split Editorial Auth Body */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2">
        <div className="grid place-items-center p-6"><VaultArt /></div>
        {/* Right: Open Hairline OAuth Column */}
        <div className="bg-[#FFFFFF] dark:bg-[#050505] px-6 py-7 lg:px-16 lg:py-12 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-md space-y-5 lg:space-y-8"
          >
            <div className="space-y-2">
              <h1 className="font-serif text-4xl sm:text-[2.6rem] leading-tight text-[#090909] dark:text-[#FFFFFF]">
                Welcome to L.O.K.
              </h1>
              <p className="text-sm text-[#535353] dark:text-[#BBBBBB]">
                Sign in to access your account. Your separate vault passphrase unlocks your encrypted items. Account sign-in, including passkeys, cannot decrypt your vault.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="border-l-2 border-[#B94A48] dark:border-[#F87171] pl-3 py-1 text-xs text-[#B94A48] dark:text-[#F87171]"
              >
                {error}
              </div>
            )}

            <div className="divide-y divide-[#090909]/12 dark:divide-white/14 border-t border-b border-[#090909]/12 dark:border-white/14">
              {providers.map((p) => {
                const isLoading = loadingProvider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!configured || loadingProvider !== null}
                    onClick={() => p.id === 'passkey' ? handlePasskey() : handleOAuth(p.id)}
                    className="flex w-full items-center justify-between py-4 px-1 text-left text-sm font-medium text-[#090909] dark:text-[#FFFFFF] hover:text-[#333333] dark:hover:text-[#DDDDDD] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer group"
                  >
                    <span className="inline-flex items-center gap-3.5">
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                      ) : (
                        p.icon
                      )}
                      <span>{isLoading ? (p.id === 'passkey' ? 'Waiting for your passkey…' : 'Redirecting...') : p.label}</span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[#535353] dark:text-[#BBBBBB] group-hover:text-[#333333] dark:group-hover:text-[#DDDDDD] transition-colors"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {!configured && (
              <div role="alert" className="border-l-2 border-[#333333] dark:border-[#DDDDDD] pl-3.5 py-1 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#333333] dark:text-[#DDDDDD]" />
                  <div className="text-xs space-y-1">
                    <div className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                      Sign-in is not enabled on this preview
                    </div>
                    <p className="text-[#535353] dark:text-[#BBBBBB] leading-relaxed">
                      Account sign-in is disabled here until cloud authentication is connected for
                      this site.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSetupGuide((v) => !v)}
                  aria-expanded={showSetupGuide}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                >
                  <span>Why am I seeing this?</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${showSetupGuide ? 'rotate-180' : ''}`}
                  />
                </button>

                {showSetupGuide && (
                  <div className="pt-1 space-y-1.5 text-[11px] leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    <p>
                      This preview environment is running without connected sign-in credentials.
                      Site administrators can configure Google and GitHub sign-in using the
                      deployment guide in the repository docs.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-6 text-xs text-[#535353] dark:text-[#BBBBBB]">
              {[
                { to: '/terms', label: 'Terms of use' },
                { to: '/privacy', label: 'Privacy policy' },
                { to: '/help', label: 'Help' },
                { to: '/contact', label: 'Support' },
              ].map((item) => (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onNavigate(item.to);
                  }}
                  className="hover:text-[#090909] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
