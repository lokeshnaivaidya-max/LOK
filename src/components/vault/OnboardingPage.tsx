import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, CheckCircle2, Loader2 } from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { createVaultKeyMaterial } from '../../lib/crypto/vaultCrypto';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { passphraseSchema } from '../../lib/security/validation';
import { logNonSensitiveSecurityEvent, saveVaultConfig } from '../../lib/supabase/vaultSync';
import { LokBrandLogo } from '../branding/LokLogo';
import { HandDrawnKeySVG } from '../landing/SketchIllustrations';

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
  const [stage, setStage] = useState<'form' | 'creating' | 'done'>('form');
  const [error, setError] = useState<string | null>(null);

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
      setError('Please acknowledge that LOK cannot recover a lost vault passphrase.');
      return;
    }

    setStage('creating');
    try {
      const { config, vek } = await createVaultKeyMaterial(passphrase, userId);
      const savedConfig = await saveVaultConfig(config);
      await logNonSensitiveSecurityEvent(userId, 'vault_initialized').catch(() => {});
      setStage('done');
      window.setTimeout(() => {
        onComplete(savedConfig, vek);
      }, 850);
    } catch (err) {
      setStage('form');
      setError(err instanceof Error ? err.message : 'Failed to initialize encrypted vault.');
    }
  };

  return (
    <div className="min-h-screen bg-[#DEE3FF] text-[#171D30] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5 lg:px-8">
        <LokBrandLogo size="sm" surface="light" />
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#5E657A] hover:text-[#171D30] transition-colors cursor-pointer"
        >
          <span>Sign out</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-6 py-10 lg:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="hidden lg:flex lg:col-span-6 justify-center">
            <HandDrawnKeySVG className="w-full max-w-[390px] h-auto" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 mx-auto w-full max-w-md space-y-6"
          >
            {stage === 'done' ? (
              <div className="space-y-4 py-8">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-[#304DA8]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Encrypted vault initialized</span>
                </div>
                <h1 className="font-serif text-4xl">Opening your workspace.</h1>
                <p className="text-sm text-[#5E657A]">
                  Your 256-bit vault key is ready in browser memory.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                    FIRST-TIME SETUP
                  </p>
                  <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98]">
                    Create your vault passphrase.
                  </h1>
                  <p className="text-xs text-[#5E657A]">
                    {userName}
                    {userEmail ? ` · ${userEmail}` : ''}
                  </p>
                  <p className="text-sm leading-relaxed text-[#5E657A]">
                    Derived locally via 600,000 PBKDF2-SHA256 iterations to protect your 256-bit
                    Vault Encryption Key. Never transmitted to Supabase.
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

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label
                      htmlFor="onboard-passphrase"
                      className="block text-[11px] font-medium text-[#304DA8]"
                    >
                      Vault passphrase (minimum 10 characters)
                    </label>
                    <div className="mt-1 flex items-center gap-3 border-b-2 border-[#304DA8]/65 pb-2 focus-within:border-[#18213B]">
                      <input
                        id="onboard-passphrase"
                        type={showPassphrase ? 'text' : 'password'}
                        required
                        minLength={10}
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                        disabled={stage === 'creating'}
                        className="w-full bg-transparent font-mono text-base text-[#171D30] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassphrase((v) => !v)}
                        className="shrink-0 text-xs font-medium text-[#304DA8] cursor-pointer"
                      >
                        {showPassphrase ? 'Hide' : 'Show'}
                      </button>
                    </div>

                    {passphrase && (
                      <div className="mt-2 space-y-1">
                        <div className="flex justify-between text-[11px] text-[#5E657A]">
                          <span>{strength.label}</span>
                          <span className="font-mono tabular-nums">~{strength.entropyBits} bits</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((step) => (
                            <div
                              key={step}
                              className={`h-0.5 rounded-full ${
                                strength.score >= step ? 'bg-[#304DA8]' : 'bg-[#171D30]/15'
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
                      className="block text-[11px] font-medium text-[#304DA8]"
                    >
                      Confirm vault passphrase
                    </label>
                    <div className="mt-1 border-b border-[#171D30]/25 pb-2 focus-within:border-[#304DA8]">
                      <input
                        id="onboard-confirm"
                        type={showPassphrase ? 'text' : 'password'}
                        required
                        value={confirmPassphrase}
                        onChange={(e) => setConfirmPassphrase(e.target.value)}
                        disabled={stage === 'creating'}
                        className="w-full bg-transparent font-mono text-base text-[#171D30] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#5E657A] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      onChange={(e) => setAcknowledged(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#304DA8]"
                    />
                    <span>
                      I understand that LOK never sees my vault passphrase and cannot recover it if
                      forgotten.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={stage === 'creating'}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18213B] px-5 py-3 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {stage === 'creating' ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Deriving keys & sealing vault...</span>
                      </>
                    ) : (
                      <>
                        <span>Create encrypted vault</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
};
