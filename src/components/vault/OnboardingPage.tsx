import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Loader2 } from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { createVaultKeyMaterial, unwrapVekExtractableWithPassphrase } from '../../lib/crypto/vaultCrypto';
import { wrapExtractableVekWithRecoveryKey } from '../../lib/crypto/recoveryKey';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { passphraseSchema } from '../../lib/security/validation';
import { createInitialVaultConfig } from '../../lib/supabase/vaultSync';
import { getSupabaseClient } from '../../lib/supabase/client';
import { maybeDispatchWelcomeEmail } from '../../lib/supabase/sessionManager';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { VaultArt } from './VaultArt';
import { ThemeToggle } from '../ThemeToggle';
import { RecoveryKitSheet } from './RecoveryKitModal';

interface OnboardingPageProps {
  userId: string;
  userName: string;
  userEmail?: string;
  onComplete: (config: VaultConfigRecord, vek: CryptoKey) => void;
  onSignOut: () => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({
  userId,
  userName,
  userEmail,
  onComplete,
  onSignOut,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [stage, setStage] = useState<'form' | 'creating' | 'recovery_kit'>('form');
  const [error, setError] = useState<string | null>(null);

  const [createdConfig, setCreatedConfig] = useState<VaultConfigRecord | null>(null);
  const [createdVek, setCreatedVek] = useState<CryptoKey | null>(null);
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string>('');

  const strength = useMemo(() => estimatePasswordStrength(passphrase), [passphrase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = passphraseSchema.safeParse(passphrase);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Passphrase does not meet minimum length.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Passphrase confirmation does not match.');
      return;
    }
    if (!acknowledged) {
      setError('Please acknowledge that LOK never sees your passphrase or recovery key.');
      return;
    }

    setStage('creating');
    try {
      const { config: baseConfig, vek } = await createVaultKeyMaterial(passphrase, userId);
      const extractableVek = await unwrapVekExtractableWithPassphrase(passphrase, baseConfig);
      const { config: configWithRecovery, recoveryKey } = await wrapExtractableVekWithRecoveryKey(
        extractableVek,
        baseConfig
      );

      const savedConfig = await createInitialVaultConfig(configWithRecovery);

      // Non-blocking fallback check in case immediate OAuth welcome delivery encountered a retryable error
      const supabase = getSupabaseClient();
      const sessionData = supabase ? await supabase.auth.getSession() : null;
      if (sessionData?.data.session) {
        maybeDispatchWelcomeEmail(sessionData.data.session);
      }

      setPassphrase('');
      setConfirmPassphrase('');
      setCreatedConfig(savedConfig);
      setCreatedVek(vek);
      setGeneratedRecoveryKey(recoveryKey);
      setStage('recovery_kit');
    } catch (err) {
      setStage('form');
      setError(err instanceof Error ? err.message : 'Failed to initialize encrypted vault.');
    }
  };

  return (
    <div className="lok-access min-h-screen bg-[#EAEAEA] dark:bg-[#171717] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5 lg:px-8">
        <LokBrandLogo size="sm" />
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
        {stage === 'recovery_kit' && createdConfig && createdVek ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-xl"
          >
            <div role="status" className="mb-5 text-center">
              <h1 className="font-serif text-2xl">Your vault is ready.</h1>
              <p className="mt-2 text-sm">Thank you for choosing L.O.K. Choose a recovery method before continuing.</p>
            </div>
            <RecoveryKitSheet
              config={createdConfig}
              accountName={userName}
              accountEmail={userEmail}
              recoveryKey={generatedRecoveryKey}
              fingerprint={createdConfig.recoveryKeyFingerprint || 'LOK-RECOVERY'}
              generatedAtIso={createdConfig.recoveryEnabledAt || createdConfig.createdAt}
              confirmButtonLabel="Open my encrypted vault"
              onConfirmDone={() => {
                setGeneratedRecoveryKey('');
                onComplete(createdConfig, createdVek);
              }}
            />
          </motion.div>
        ) : (
          <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="hidden lg:flex lg:col-span-6 justify-center">
              <VaultArt />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 mx-auto w-full max-w-md space-y-6"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                  FIRST-TIME SETUP
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98]">
                  Create your vault passphrase.
                </h1>
                <p className="text-xs text-[#535353] dark:text-[#BBBBBB]">
                  {userName}
                  {userEmail ? ` · ${userEmail}` : ''}
                </p>
                <p className="text-sm leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                  Your passphrase unlocks your vault on your devices. We will give you a Personal Recovery Key to save offline. If you forget your passphrase, the key lets you recover your saved items after verifying your identity.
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

              <form aria-busy={stage === 'creating'} onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="onboard-passphrase"
                    className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                  >
                    Vault passphrase (minimum 10 characters)
                  </label>
                  <div className="mt-1 flex items-center gap-3 border-b-2 border-[#333333]/65 dark:border-[#DDDDDD]/55 pb-2 focus-within:border-[#090909] dark:focus-within:border-[#DDDDDD]">
                    <input
                      id="onboard-passphrase"
                      type={showPassphrase ? 'text' : 'password'}
                      required
                      minLength={10}
                      value={passphrase}
                      onChange={(e) => setPassphrase(e.target.value)}
                      disabled={stage === 'creating'}
                      className="w-full bg-transparent font-mono text-base text-[#090909] dark:text-[#FFFFFF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassphrase((v) => !v)}
                      className="shrink-0 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] cursor-pointer"
                    >
                      {showPassphrase ? 'Hide' : 'Show'}
                    </button>
                  </div>

                  {passphrase && (
                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between text-[11px] text-[#535353] dark:text-[#BBBBBB]">
                        <span>{strength.label}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-0.5 rounded-full ${
                              strength.score >= step
                                ? 'bg-[#333333] dark:bg-[#DDDDDD]'
                                : 'bg-[#090909]/15 dark:bg-white/20'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="onboard-confirm"
                    className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                  >
                    Confirm vault passphrase
                  </label>
                  <div className="mt-1 border-b border-[#090909]/25 dark:border-white/25 pb-2 focus-within:border-[#333333] dark:focus-within:border-[#DDDDDD]">
                    <input
                      id="onboard-confirm"
                      type={showPassphrase ? 'text' : 'password'}
                      required
                      value={confirmPassphrase}
                      onChange={(e) => setConfirmPassphrase(e.target.value)}
                      disabled={stage === 'creating'}
                      className="w-full bg-transparent font-mono text-base text-[#090909] dark:text-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#333333] dark:accent-[#FFFFFF]"
                  />
                  <span>
                    I will save my Recovery Kit outside my vault. If I lose both my passphrase and Recovery Key, LOK cannot decrypt my saved items.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={stage === 'creating'}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {stage === 'creating' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span role="status">Setting up your encrypted vault...</span>
                    </>
                  ) : (
                    <>
                      <span>Create encrypted vault</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </main>
    </div>
  );
};
