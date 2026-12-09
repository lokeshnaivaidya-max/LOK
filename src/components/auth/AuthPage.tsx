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
import { ThemeToggle } from '../Liquid';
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

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const configured = isSupabaseConfigured();
  const missingVars = getMissingSupabaseVars();
  const siteUrl = getSiteUrl();
  const [loadingProvider, setLoadingProvider] = useState<OAuthProviderId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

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
  ];

  return (
    <div className="min-h-screen bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5] flex flex-col">
      {/* Minimal split-page header */}
      <header className="relative z-10 flex w-full items-center justify-between px-6 py-4 lg:px-10 bg-transparent lg:bg-gradient-to-r lg:from-[#DEE3FF] lg:dark:from-[#131620] lg:from-50% lg:to-[#F6F7FA] lg:dark:to-[#060606] lg:to-50%">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigate('/');
          }}
          className="cursor-pointer"
          aria-label="Back to LOK home"
        >
          <LokBrandLogo size="sm" surface="light" />
        </a>
        <div className="flex items-center gap-4 shrink-0">
          <ThemeToggle compact />
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to LOK</span>
          </a>
        </div>
      </header>

      {/* Split Editorial Auth Body */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2">
        {/* Left: Periwinkle Sketchbook Showcase */}
        <div className="bg-[#DEE3FF] dark:bg-[#131620] px-6 py-7 lg:px-14 lg:py-12 flex flex-col justify-center">
          <div className="mx-auto w-full max-w-md space-y-4 lg:space-y-8">
            <div>
              <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl leading-[0.95] text-[#171D30] dark:text-[#F4F4F5]">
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
        <div className="bg-[#F6F7FA] dark:bg-[#060606] px-6 py-7 lg:px-16 lg:py-12 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-md space-y-5 lg:space-y-8"
          >
            <div className="space-y-2">
              <h1 className="font-serif text-4xl sm:text-[2.6rem] leading-tight text-[#171D30] dark:text-[#F4F4F5]">
                Welcome to LOK.
              </h1>
              <p className="text-sm text-[#5E657A] dark:text-[#A1A1AA]">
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

            <div className="divide-y divide-[#171D30]/12 border-t border-b border-[#171D30]/12 dark:border-white/14">
              {providers.map((p) => {
                const isLoading = loadingProvider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!configured || loadingProvider !== null}
                    onClick={() => handleOAuth(p.id)}
                    className="flex w-full items-center justify-between py-4 px-1 text-left text-sm font-medium text-[#171D30] dark:text-[#F4F4F5] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer group"
                  >
                    <span className="inline-flex items-center gap-3.5">
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#304DA8] dark:text-[#8FA6FF]" aria-hidden="true" />
                      ) : (
                        p.icon
                      )}
                      <span>{isLoading ? 'Redirecting...' : p.label}</span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[#5E657A] dark:text-[#A1A1AA] group-hover:text-[#304DA8] transition-colors"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {!configured && (
              <div role="alert" className="border-l-2 border-[#304DA8] pl-3.5 py-1 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#304DA8] dark:text-[#8FA6FF]" />
                  <div className="text-xs space-y-1">
                    <div className="font-medium text-[#171D30] dark:text-[#F4F4F5]">
                      Supabase environment configuration required
                    </div>
                    <p className="text-[#5E657A] dark:text-[#A1A1AA] leading-relaxed">
                      OAuth sign-in requires{' '}
                      <span className="font-mono text-[#171D30] dark:text-[#F4F4F5]">{missingVars.join(', ')}</span>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSetupGuide((v) => !v)}
                  aria-expanded={showSetupGuide}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                >
                  <span>Setup details</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${showSetupGuide ? 'rotate-180' : ''}`}
                  />
                </button>

                {showSetupGuide && (
                  <div className="pt-1 space-y-1.5 text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                    <p>
                      Run{' '}
                      <span className="font-mono text-[#171D30] dark:text-[#F4F4F5]">
                        supabase/migrations/20260101000001_lok_initial_schema.sql
                      </span>
                      , enable Google and GitHub OAuth with callback{' '}
                      <span className="font-mono text-[#171D30] dark:text-[#F4F4F5] break-all">
                        {siteUrl}/auth/callback
                      </span>
                      , and configure your <span className="font-mono">NEXT_PUBLIC_*</span> vars.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-6 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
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
                  className="hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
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
