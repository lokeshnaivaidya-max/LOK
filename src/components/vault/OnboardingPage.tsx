import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { createVaultKeyMaterial } from '../../lib/crypto/vaultCrypto';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { passphraseSchema } from '../../lib/security/validation';
import { logNonSensitiveSecurityEvent, saveVaultConfig } from '../../lib/supabase/vaultSync';
import { LokWordmark } from '../branding/LokLogo';
import { VaultLockMechanism } from '../motion/MotionPrimitives';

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
      }, 900);
    } catch (err) {
      setStage('form');
      setError(err instanceof Error ? err.message : 'Failed to initialize encrypted vault.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0] flex items-center justify-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl rounded-3xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-7 sm:p-10 space-y-6"
      >
        <div className="flex items-center justify-between">
          <LokWordmark size="sm" />
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] cursor-pointer"
          >
            Sign out
          </button>
        </div>

        {stage === 'done' ? (
          <div className="py-10 text-center space-y-4">
            <div className="flex justify-center">
              <VaultLockMechanism locked={false} size={108} />
            </div>
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[#6A8E68] dark:text-[#B8C9B7]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Encrypted vault initialized</span>
            </div>
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
              Opening your unlocked workspace...
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                Welcome, {userName}
                {userEmail ? ` · ${userEmail}` : ''}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl">
                Create your vault passphrase
              </h1>
              <p className="text-sm leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                Your vault passphrase never leaves this device. LOK uses it to derive a wrapping key
                (600,000 PBKDF2-SHA256 iterations) that protects a randomly generated 256-bit Vault
                Encryption Key.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#B94A48]/40 bg-[#B94A48]/10 px-3.5 py-2.5 text-xs text-[#B94A48]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="onboard-passphrase" className="block text-xs font-medium mb-1">
                  Vault Passphrase (minimum 10 characters)
                </label>
                <div className="relative">
                  <input
                    id="onboard-passphrase"
                    type={showPassphrase ? 'text' : 'password'}
                    required
                    minLength={10}
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    disabled={stage === 'creating'}
                    className="w-full rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#F5F3E9]/70 dark:bg-[#101110] px-3.5 py-2.5 pr-10 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((v) => !v)}
                    aria-label={showPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#777B72] cursor-pointer"
                  >
                    {showPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {passphrase && (
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>{strength.label}</span>
                      <span className="font-mono text-[#777B72] dark:text-[#A4AAA1] tabular-nums">
                        ~{strength.entropyBits} bits
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full ${
                            strength.score >= step
                              ? 'bg-[#B8C9B7]'
                              : 'bg-[#191919]/10 dark:bg-[#F4F4F0]/10'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="onboard-confirm" className="block text-xs font-medium mb-1">
                  Confirm Vault Passphrase
                </label>
                <input
                  id="onboard-confirm"
                  type={showPassphrase ? 'text' : 'password'}
                  required
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  disabled={stage === 'creating'}
                  className="w-full rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#F5F3E9]/70 dark:bg-[#101110] px-3.5 py-2.5 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]"
                />
              </div>

              <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#F5F3E9]/80 dark:bg-[#101110] p-4 space-y-2.5">
                <div className="flex items-start gap-2.5 text-xs">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#C49A45]" aria-hidden="true" />
                  <p className="leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                    <strong className="text-[#191919] dark:text-[#F4F4F0]">
                      Recovery Limitation:
                    </strong>{' '}
                    Because LOK never transmits your passphrase or stores recovery backdoors,
                    forgetting this passphrase permanently locks encrypted records.
                  </p>
                </div>
                <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#191919] dark:accent-[#B8C9B7]"
                  />
                  <span>
                    I understand that my vault passphrase cannot be reset by LOK or Supabase.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={stage === 'creating'}
                className="w-full rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-5 py-3 text-sm font-medium text-[#F5F3E9] dark:text-[#101110] disabled:opacity-60 cursor-pointer"
              >
                {stage === 'creating'
                  ? 'Deriving keys & sealing vault...'
                  : 'Create Encrypted Vault'}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
};
