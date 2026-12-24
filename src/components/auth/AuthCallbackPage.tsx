import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase/client';
import type { Session } from '@supabase/supabase-js';
import { completeOAuthCallback } from '../../lib/supabase/oauthCallback';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ErrorView } from '../errors/ErrorPage';

interface AuthCallbackPageProps {
  onNavigate: (to: string, replace?: boolean) => void;
  onAuthenticated: (session: Session) => void;
}

export const AuthCallbackPage: React.FC<AuthCallbackPageProps> = ({ onNavigate, onAuthenticated }) => {
  const [status, setStatus] = useState<'verifying' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const authenticatedRef = useRef(onAuthenticated);
  authenticatedRef.current = onAuthenticated;
  const completionRef = useRef<Promise<Session> | null>(null);

  useEffect(() => {
    let active = true;

    async function completeCallback() {
      try {
        if (!isSupabaseConfigured()) {
          throw new Error('Sign-in service is not configured for this site.');
        }

        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Unable to start the sign-in service.');

        // Reuse the same promise if this effect is restarted. The parent waits for
        // this explicit result rather than racing the callback with auth startup.
        completionRef.current ??= completeOAuthCallback(supabase.auth, new URL(window.location.href));
        const session = await completionRef.current;
        if (!active) return;

        // Remove one-time OAuth parameters before entering the private workspace.
        // This also normalizes providers that return to the site's root.
        window.history.replaceState({}, '', '/auth/callback');
        authenticatedRef.current(session);
      } catch (err) {
        if (!active) return;
        window.history.replaceState({}, '', '/auth/callback');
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
    <div className="min-h-screen bg-[#EAEAEA] dark:bg-[#171717] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <LokBrandLogo size="sm" surface="light" />
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="max-w-md space-y-4">
          <Loader2 className="h-5 w-5 animate-spin text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
          <h1 className="font-serif text-4xl">Completing sign-in.</h1>
          <p className="text-sm text-[#535353] dark:text-[#BBBBBB]">
            Verifying your session and checking your encrypted vault configuration.
          </p>
        </div>
      </main>
    </div>
  );
};
