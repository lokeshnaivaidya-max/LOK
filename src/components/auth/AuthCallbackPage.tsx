import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase/client';
import { fetchVaultConfig } from '../../lib/supabase/vaultSync';
import { LokWordmark } from '../branding/LokLogo';
import { VaultLockMechanism } from '../motion/MotionPrimitives';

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
    <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0] flex items-center justify-center px-6">
      <div className="w-full max-w-md rounded-3xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-8 text-center space-y-5">
        <div className="flex justify-center">
          <VaultLockMechanism locked={status === 'error'} size={88} />
        </div>
        <div className="flex justify-center">
          <LokWordmark size="sm" />
        </div>

        {status === 'verifying' ? (
          <div className="space-y-2">
            <h1 className="font-serif text-2xl">Completing sign-in</h1>
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
              Verifying your OAuth session and checking encrypted vault configuration...
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#B94A48]">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>Authentication callback failed</span>
            </div>
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">{errorMessage}</p>
            <button
              type="button"
              onClick={() => onNavigate('/auth', true)}
              className="rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-5 py-2.5 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
            >
              Return to Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
