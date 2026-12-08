
import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from '../../lib/supabase/client';
import { fetchVaultConfig } from '../../lib/supabase/vaultSync';
import { LokBrandLogo } from '../branding/LokLogo';

interface AuthCallbackPageProps {
  onNavigate: (to: string, replace?: boolean) => void;
}

export const AuthCallbackPage: React.FC<AuthCallbackPageProps> = ({
  onNavigate,
}) => {
  const [status, setStatus] = useState<'verifying' | 'error'>(
    'verifying'
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function completeCallback() {
      try {
        if (!isSupabaseConfigured()) {
          throw new Error(
            'Supabase environment variables are not configured.'
          );
        }

        const params = new URLSearchParams(window.location.search);

        const urlError =
          params.get('error_description') ||
          params.get('error');

        if (urlError) {
          throw new Error(urlError);
        }

        const supabase = getSupabaseClient();

        if (!supabase) {
          throw new Error(
            'Unable to initialize Supabase authentication.'
          );
        }

        // Supabase automatically handles the PKCE code exchange.
        // Do not call exchangeCodeForSession() again.

        const {
          data: { session },
          error: sessionErr,
        } = await supabase.auth.getSession();

        if (sessionErr) {
          throw sessionErr;
        }

        if (!session) {
          throw new Error(
            'No active OAuth session was returned. Please return to sign in and try again.'
          );
        }

        if (!active) return;

        const config = await fetchVaultConfig(session.user.id);

        if (!active) return;

        // Clear the OAuth callback URL.
        window.history.replaceState(
          {},
          '',
          '/auth/callback'
        );

        // New users create their encrypted vault.
        // Existing users continue to vault unlock.
        if (!config) {
          onNavigate('/onboarding', true);
        } else {
          onNavigate('/vault', true);
        }
      } catch (err) {
        if (!active) return;

        setStatus('error');

        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to complete authentication.'
        );
      }
    }

    void completeCallback();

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
              <Loader2
                className="h-5 w-5 animate-spin text-[#304DA8]"
                aria-hidden="true"
              />

              <h1 className="font-serif text-4xl">
                Completing sign-in.
              </h1>

              <p className="text-sm text-[#5E657A]">
                Verifying your session and checking your
                encrypted vault configuration.
              </p>
            </>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B94A48]">
                <AlertCircle
                  className="h-4 w-4"
                  aria-hidden="true"
                />

                <span>Authentication callback failed</span>
              </div>

              <h1 className="font-serif text-3xl">
                Unable to finish sign-in.
              </h1>

              <p className="text-sm text-[#5E657A]">
                {errorMessage}
              </p>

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
