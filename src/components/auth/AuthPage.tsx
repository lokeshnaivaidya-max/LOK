import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ArrowLeft, ChevronDown, Loader2, Shield } from 'lucide-react';
import type { OAuthProviderId } from '../../types/vault';
import {
  getMissingSupabaseVars,
  getSiteUrl,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../../lib/supabase/client';
import { LokWordmark } from '../branding/LokLogo';
import { VaultLockMechanism } from '../motion/MotionPrimitives';
import { ThemeSwitcher } from '../../hooks/useTheme';

interface AuthPageProps {
  onNavigate: (to: string) => void;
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

const AppleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const configured = isSupabaseConfigured();
  const missingVars = getMissingSupabaseVars();
  const siteUrl = getSiteUrl();
  const [loadingProvider, setLoadingProvider] = useState<OAuthProviderId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(!configured);

  const handleOAuth = async (provider: OAuthProviderId) => {
    setError(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError('Supabase environment variables are not configured yet.');
      return;
    }

    setLoadingProvider(provider);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${siteUrl}/auth/callback`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setLoadingProvider(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start OAuth sign-in.');
      setLoadingProvider(null);
    }
  };

  const providers: Array<{ id: OAuthProviderId; label: string; icon: React.ReactNode }> = [
    { id: 'google', label: 'Continue with Google', icon: <GoogleLogo /> },
    { id: 'github', label: 'Continue with GitHub', icon: <GitHubLogo /> },
    { id: 'apple', label: 'Continue with Apple', icon: <AppleLogo /> },
  ];

  return (
    <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to LOK</span>
        </button>
        <ThemeSwitcher compact />
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md space-y-6 rounded-3xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-7 sm:p-9 shadow-sm"
        >
          <div className="flex flex-col items-center text-center space-y-3">
            <VaultLockMechanism locked size={82} />
            <LokWordmark size="md" showCaption />
            <h1 className="pt-2 font-serif text-3xl text-[#191919] dark:text-[#F4F4F0]">
              Sign in to your vault
            </h1>
            <p className="text-xs leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
              Authenticate with Google, GitHub, or Apple to sync encrypted records. After sign-in,
              your separate vault passphrase decrypts everything locally.
            </p>
          </div>

          {!configured && (
            <div
              role="alert"
              className="rounded-2xl border border-[#191919]/15 dark:border-[#B8C9B7]/30 bg-[#F5F3E9] dark:bg-[#101110] p-4 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#191919] dark:text-[#B8C9B7]" />
                <div className="space-y-1 text-xs">
                  <div className="font-medium text-[#191919] dark:text-[#F4F4F0]">
                    Supabase configuration required
                  </div>
                  <p className="text-[#777B72] dark:text-[#A4AAA1] leading-relaxed">
                    Sign-in is disabled until your Supabase project variables are configured:
                  </p>
                  <ul className="font-mono text-[11px] text-[#191919] dark:text-[#B8C9B7] space-y-0.5 pt-1">
                    {missingVars.map((v) => (
                      <li key={v}>• {v}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#B94A48]/40 bg-[#B94A48]/10 px-3.5 py-2.5 text-xs text-[#B94A48]"
            >
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            {providers.map((p) => {
              const isLoading = loadingProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!configured || loadingProvider !== null}
                  onClick={() => handleOAuth(p.id)}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#101110] px-4 py-3 text-sm font-medium text-[#191919] dark:text-[#F4F4F0] hover:border-[#191919]/40 dark:hover:border-[#B8C9B7]/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    p.icon
                  )}
                  <span>{isLoading ? 'Redirecting...' : p.label}</span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#191919]/10 dark:border-[#F4F4F0]/10 pt-4">
            <button
              type="button"
              onClick={() => setShowSetupGuide((v) => !v)}
              aria-expanded={showSetupGuide}
              className="flex w-full items-center justify-between text-xs font-medium text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>OAuth & Supabase setup instructions</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showSetupGuide ? 'rotate-180' : ''}`}
              />
            </button>

            {showSetupGuide && (
              <div className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                <p>
                  1. Create a Supabase project and run{' '}
                  <span className="font-mono break-all text-[#191919] dark:text-[#F4F4F0]">
                    supabase/migrations/20260101000001_lok_initial_schema.sql
                  </span>
                  .
                </p>
                <p>
                  2. In Supabase Authentication → Providers, enable Google, GitHub, and Apple OAuth
                  and add the callback redirect URL:
                </p>
                <div className="rounded-lg border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#F5F3E9] dark:bg-[#101110] px-2.5 py-1.5 font-mono text-[10px] break-all text-[#191919] dark:text-[#B8C9B7]">
                  {siteUrl}/auth/callback
                </div>
                <p>
                  3. Set <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span>,{' '}
                  <span className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</span>, and{' '}
                  <span className="font-mono">NEXT_PUBLIC_SITE_URL</span> in Vercel or{' '}
                  <span className="font-mono">.env.local</span>.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
};
