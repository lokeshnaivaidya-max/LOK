import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Loader2, ShieldCheck } from 'lucide-react';
import { getSupabaseClient } from '../../lib/supabase/client';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { HandDrawnKeySVG } from '../landing/SketchIllustrations';

export interface MfaFactorSummary {
  id: string;
  friendlyName?: string;
}

interface MfaChallengePageProps {
  userName: string;
  userEmail?: string;
  factors: MfaFactorSummary[];
  onVerified: () => Promise<void> | void;
  onSignOut: () => void;
}

export const MfaChallengePage: React.FC<MfaChallengePageProps> = ({
  userName,
  userEmail,
  factors,
  onVerified,
  onSignOut,
}) => {
  const [selectedFactorId, setSelectedFactorId] = useState<string>(factors[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (factors.length > 0 && !factors.some((f) => f.id === selectedFactorId)) {
      setSelectedFactorId(factors[0].id);
    }
  }, [factors, selectedFactorId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = code.replace(/\D/g, '');
    if (normalized.length !== 6) {
      setError('Enter the 6-digit verification code from your authenticator app.');
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase || !selectedFactorId) {
      setError('Authenticator service is unavailable.');
      return;
    }

    setVerifying(true);
    try {
      const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
        factorId: selectedFactorId,
      });
      if (chErr || !challenge) {
        throw new Error(chErr?.message || 'Unable to start two-factor challenge.');
      }

      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId: selectedFactorId,
        challengeId: challenge.id,
        code: normalized,
      });
      if (verErr) {
        throw new Error(verErr.message || 'Invalid authenticator code.');
      }

      setCode('');
      await onVerified();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Two-factor verification failed. Check the time sync on your authenticator.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EAEAEA] dark:bg-[#171717] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5 lg:px-8">
        <LokBrandLogo size="sm" surface="light" />
        <div className="ml-auto mr-5"><ThemeToggle monochrome /></div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
        >
          <span>Sign out</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-6 py-10 lg:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="hidden lg:flex lg:col-span-6 justify-center">
            <HandDrawnKeySVG className="grayscale w-full max-w-[390px] h-auto" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 mx-auto w-full max-w-md space-y-6"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>TWO-FACTOR AUTHENTICATION</span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] text-[#090909] dark:text-[#FFFFFF]">
                Verify your authenticator.
              </h1>
              <p className="text-xs text-[#535353] dark:text-[#BBBBBB]">
                {userName}
                {userEmail ? ` · ${userEmail}` : ''}
              </p>
              <p className="text-sm leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                Enter the 6-digit code from your authenticator app before unlocking your vault.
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

            <form onSubmit={handleSubmit} className="space-y-5">
              {factors.length > 1 && (
                <div>
                  <label
                    htmlFor="mfa-factor-select"
                    className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                  >
                    Authenticator device
                  </label>
                  <select
                    id="mfa-factor-select"
                    value={selectedFactorId}
                    onChange={(e) => setSelectedFactorId(e.target.value)}
                    className="mt-1.5 w-full bg-transparent border-b border-[#090909]/25 dark:border-white/25 pb-2 text-xs text-[#090909] dark:text-[#FFFFFF] focus:border-[#333333] focus:outline-none cursor-pointer"
                  >
                    {factors.map((f, idx) => (
                      <option
                        key={f.id}
                        value={f.id}
                        className="bg-white dark:bg-[#121212] text-[#090909] dark:text-[#FFFFFF]"
                      >
                        {f.friendlyName || `Authenticator ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="mfa-totp-code"
                  className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                >
                  6-digit authenticator code
                </label>
                <div className="mt-1.5 border-b-2 border-[#333333]/65 dark:border-[#DDDDDD]/65 pb-2 focus-within:border-[#090909] dark:focus-within:border-[#DDDDDD]">
                  <input
                    id="mfa-totp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    autoFocus
                    className="w-full bg-transparent font-mono text-2xl tracking-[0.28em] text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/40 dark:placeholder:text-[#BBBBBB]/55 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={verifying || code.length !== 6}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors disabled:opacity-55 cursor-pointer"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Verifying authenticator...</span>
                  </>
                ) : (
                  <>
                    <span>Continue to vault</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
