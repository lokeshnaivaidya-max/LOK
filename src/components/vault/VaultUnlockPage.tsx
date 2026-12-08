import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Loader2, LogOut } from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { unlockVaultKey } from '../../lib/crypto/vaultCrypto';
import { LokWordmark } from '../branding/LokLogo';
import { VaultLockMechanism } from '../motion/MotionPrimitives';
import { ThemeSwitcher } from '../../hooks/useTheme';

interface VaultUnlockPageProps {
  config: VaultConfigRecord;
  userName: string;
  userEmail?: string;
  onUnlock: (vek: CryptoKey) => void;
  onSignOut: () => void;
}

export const VaultUnlockPage: React.FC<VaultUnlockPageProps> = ({
  config,
  userName,
  userEmail,
  onUnlock,
  onSignOut,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!passphrase) return;

    setUnlocking(true);
    try {
      const vek = await unlockVaultKey(passphrase, config);
      setPassphrase('');
      onUnlock(vek);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Incorrect vault passphrase. Please verify and try again.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0] flex flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <LokWordmark size="sm" />
        <div className="flex items-center gap-3">
          <ThemeSwitcher compact />
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 text-xs text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md rounded-3xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-8 space-y-6 text-center"
        >
          <div className="flex justify-center">
            <VaultLockMechanism locked={!unlocking} size={96} />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
              {userName}
              {userEmail ? ` · ${userEmail}` : ''}
            </p>
            <h1 className="font-serif text-3xl">Unlock your vault</h1>
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
              Enter your vault passphrase to unwrap your encryption key in memory.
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

          <form onSubmit={handleUnlock} className="space-y-4 text-left">
            <div>
              <label htmlFor="unlock-passphrase" className="block text-xs font-medium mb-1">
                Vault Passphrase
              </label>
              <div className="relative">
                <input
                  id="unlock-passphrase"
                  type={showPassphrase ? 'text' : 'password'}
                  required
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  autoFocus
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
            </div>

            <button
              type="submit"
              disabled={unlocking}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-5 py-3 text-sm font-medium text-[#F5F3E9] dark:text-[#101110] disabled:opacity-60 cursor-pointer"
            >
              {unlocking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{unlocking ? 'Deriving Key...' : 'Unlock Vault'}</span>
            </button>
          </form>
        </motion.div>
      </main>
    </div>
  );
};
