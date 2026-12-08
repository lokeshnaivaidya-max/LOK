import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase/client';
import { fetchVaultConfig } from '../../lib/supabase/vaultSync';
import { LokBrandLogo } from '../branding/LokLogo';

interface AuthCallbackPageProps {
  onNavigate: (to: string, replace?: boolean) => void;
}

export const AuthCallbackPage: React.FC<AuthCallbackPageProps> = ({ onNavigate }) => {
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function completeCallback() {
      if (!isSupabaseConfigured()) {
        if (active) {
          setStatus('error');
          setErrorMessage('Supabase environment variables are not configured.');
        }
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) return;

      const params = new URLSearchParams(window.location.search);
      const urlError = params.get('error_description') || params.get('error');
      if (urlError) {
        if (active) {
          setStatus('error');
          setErrorMessage(urlError);
        }
        return;
      }

      const code = params.get('code');
      if (code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeErr && active) {
          setStatus('error');
          setErrorMessage(exchangeErr.message);
          return;
        }
      }

      const {
        data: { session },
        error: sessionErr,
      } = await supabase.auth.getSession();

      if (sessionErr || !session) {
        if (active) {
          setStatus('error');
          setErrorMessage(
            sessionErr?.message ?? 'No active OAuth session was returned from the callback.'
          );
        }
        return;
      }

      try {
        const config = await fetchVaultConfig(session.user.id);
        if (!active) return;
        if (!config) {
          onNavigate('/onboarding', true);
        } else {
          onNavigate('/vault', true);
        }
      } catch (err) {
        if (active) {
          setStatus('error');
          setErrorMessage(err instanceof Error ? err.message : 'Unable to check vault status.');
        }
      }
    }

    completeCallback();
    return () => {
      active = false;
    };
  }, [onNavigate]);

  return (
    <div className="min-h-screen bg-[#DEE3FF] text-[#171D30] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <LokBrandLogo size="sm" surface="light" />
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="max-w-md space-y-4">
          {status === 'verifying' ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-[#304DA8]" aria-hidden="true" />
              <h1 className="font-serif text-4xl">Completing sign-in.</h1>
              <p className="text-sm text-[#5E657A]">
                Verifying your session and checking your encrypted vault configuration.
              </p>
            </>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B94A48]">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span>Authentication callback failed</span>
              </div>
              <h1 className="font-serif text-3xl">Unable to finish sign-in.</h1>
              <p className="text-sm text-[#5E657A]">{errorMessage}</p>
              <button
                type="button"
                onClick={() => onNavigate('/auth', true)}
                className="rounded-lg bg-[#18213B] px-5 py-2.5 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors cursor-pointer"
              >
                Return to sign in
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
