import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Loader2 } from 'lucide-react';
import type { OAuthProviderId } from '../../types/vault';
import {
  getMissingSupabaseVars,
  getSiteUrl,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../../lib/supabase/client';
import { LokBrandLogo } from '../branding/LokLogo';
import { HeroSketchbookSVG, OrangeUnderlineSVG } from '../landing/SketchIllustrations';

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
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [legalNote, setLegalNote] = useState<'terms' | 'privacy' | null>(null);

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
    <div className="min-h-screen bg-[#F6F7FA] text-[#171D30] flex flex-col">
      {/* Minimal split-page header */}
      <header className="relative z-10 flex w-full items-center justify-between px-6 py-4 lg:px-10 bg-transparent lg:bg-gradient-to-r lg:from-[#DEE3FF] lg:from-50% lg:to-[#F6F7FA] lg:to-50%">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer"
          aria-label="Back to LOK home"
        >
          <LokBrandLogo size="sm" surface="light" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E657A] hover:text-[#171D30] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to LOK</span>
        </button>
      </header>

      {/* Split Editorial Auth Body */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2">
        {/* Left: Periwinkle Sketchbook Showcase */}
        <div className="bg-[#DEE3FF] px-6 py-7 lg:px-14 lg:py-12 flex flex-col justify-center">
          <div className="mx-auto w-full max-w-md space-y-4 lg:space-y-8">
            <div>
              <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl leading-[0.95] text-[#171D30]">
                Make it
                <br />
                <span className="relative inline-block">
                  <span>yours.</span>
                  <OrangeUnderlineSVG className="mt-1 w-28 lg:w-32" />
                </span>
              </h2>
            </div>

            <HeroSketchbookSVG className="w-full max-w-[205px] sm:max-w-[270px] lg:max-w-[360px] h-auto mx-auto lg:mx-0" />
          </div>
        </div>

        {/* Right: Open Hairline OAuth Column */}
        <div className="bg-[#F6F7FA] px-6 py-7 lg:px-16 lg:py-12 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-md space-y-5 lg:space-y-8"
          >
            <div className="space-y-2">
              <h1 className="font-serif text-4xl sm:text-[2.6rem] leading-tight text-[#171D30]">
                Welcome to LOK.
              </h1>
              <p className="text-sm text-[#5E657A]">
                Sign in to open your personal vault.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="border-l-2 border-[#B94A48] pl-3 py-1 text-xs text-[#B94A48]"
              >
                {error}
              </div>
            )}

            <div className="divide-y divide-[#171D30]/12 border-t border-b border-[#171D30]/12">
              {providers.map((p) => {
                const isLoading = loadingProvider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!configured || loadingProvider !== null}
                    onClick={() => handleOAuth(p.id)}
                    className="flex w-full items-center justify-between py-4 px-1 text-left text-sm font-medium text-[#171D30] hover:text-[#304DA8] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer group"
                  >
                    <span className="inline-flex items-center gap-3.5">
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#304DA8]" aria-hidden="true" />
                      ) : (
                        p.icon
                      )}
                      <span>{isLoading ? 'Redirecting...' : p.label}</span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[#5E657A] group-hover:text-[#304DA8] transition-colors"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {!configured && (
              <div role="alert" className="border-l-2 border-[#304DA8] pl-3.5 py-1 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#304DA8]" />
                  <div className="text-xs space-y-1">
                    <div className="font-medium text-[#171D30]">
                      Supabase environment configuration required
                    </div>
                    <p className="text-[#5E657A] leading-relaxed">
                      OAuth sign-in requires{' '}
                      <span className="font-mono text-[#171D30]">{missingVars.join(', ')}</span>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSetupGuide((v) => !v)}
                  aria-expanded={showSetupGuide}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#304DA8] hover:underline cursor-pointer"
                >
                  <span>Setup details</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${showSetupGuide ? 'rotate-180' : ''}`}
                  />
                </button>

                {showSetupGuide && (
                  <div className="pt-1 space-y-1.5 text-[11px] leading-relaxed text-[#5E657A]">
                    <p>
                      Run{' '}
                      <span className="font-mono text-[#171D30]">
                        supabase/migrations/20260101000001_lok_initial_schema.sql
                      </span>
                      , enable Google, GitHub, and Apple OAuth with callback{' '}
                      <span className="font-mono text-[#171D30] break-all">
                        {siteUrl}/auth/callback
                      </span>
                      , and configure your <span className="font-mono">NEXT_PUBLIC_*</span> vars.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 space-y-3">
              <div className="flex items-center gap-6 text-xs text-[#5E657A]">
                <button
                  type="button"
                  onClick={() => setLegalNote((v) => (v === 'terms' ? null : 'terms'))}
                  className="hover:text-[#171D30] transition-colors cursor-pointer"
                >
                  Terms of use
                </button>
                <button
                  type="button"
                  onClick={() => setLegalNote((v) => (v === 'privacy' ? null : 'privacy'))}
                  className="hover:text-[#171D30] transition-colors cursor-pointer"
                >
                  Privacy policy
                </button>
              </div>

              {legalNote && (
                <p className="text-xs leading-relaxed text-[#5E657A] border-t border-[#171D30]/10 pt-3">
                  {legalNote === 'privacy'
                    ? 'LOK encrypts and decrypts every password, note, and collection strictly in your browser using AES-256-GCM and a separate vault passphrase that never leaves your device.'
                    : 'Your account gives you authenticated sync of ciphertext records you own. Because LOK holds zero recovery keys, safeguarding your vault passphrase and encrypted backups remains your responsibility.'}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
