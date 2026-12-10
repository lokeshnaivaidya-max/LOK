import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase/client';
import { dispatchClientSecurityEmail } from '../../lib/supabase/sessionManager';
import { fetchVaultConfig } from '../../lib/supabase/vaultSync';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ErrorView } from '../errors/ErrorPage';

interface AuthCallbackPageProps {
  onNavigate: (to: string, replace?: boolean) => void;
}

export const AuthCallbackPage: React.FC<AuthCallbackPageProps> = ({ onNavigate }) => {
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const navigateRef = useRef(onNavigate);
  navigateRef.current = onNavigate;

  useEffect(() => {
    let active = true;

    async function completeCallback() {
      try {
        if (!isSupabaseConfigured()) {
          throw new Error('Sign-in service is not configured for this site.');
        }

        const params = new URLSearchParams(window.location.search);
        const urlError = params.get('error_description') || params.get('error');

        if (urlError) {
          throw new Error(urlError);
        }

        const supabase = getSupabaseClient();
        if (!supabase) {
          throw new Error('Unable to start the sign-in service.');
        }

        // Supabase automatically handles the PKCE code exchange (detectSessionInUrl: true).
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
            'We could not confirm your sign-in session. Please return and try signing in again.'
          );
        }

        if (!active) return;

        const config = await fetchVaultConfig(session.user.id);
        if (!active) return;

        if (!config && session.user.email_confirmed_at && session.access_token) {
          void dispatchClientSecurityEmail(session.access_token, { template: 'welcome' });
        }

        window.history.replaceState({}, '', '/auth/callback');

        if (!config) {
          navigateRef.current('/onboarding', true);
        } else {
          navigateRef.current('/vault', true);
        }
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to complete authentication.'
        );
      }
    }

    void completeCallback();

    return () => {
      active = false;
    };
  }, []);

  if (status === 'error') {
    return (
      <ErrorView
        variant="auth_failure"
        detailMessage={
          errorMessage ||
          'Authentication could not be verified. Please return to sign in with Google or GitHub.'
        }
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#DEE3FF] dark:bg-[#131620] text-[#171D30] dark:text-[#F4F4F5] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <LokBrandLogo size="sm" surface="light" />
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="max-w-md space-y-4">
          <Loader2 className="h-5 w-5 animate-spin text-[#304DA8] dark:text-[#8FA6FF]" aria-hidden="true" />
          <h1 className="font-serif text-4xl">Completing sign-in.</h1>
          <p className="text-sm text-[#5E657A] dark:text-[#A1A1AA]">
            Verifying your session and checking your encrypted vault configuration.
          </p>
        </div>
      </main>
    </div>
  );
};
