import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Loader2 } from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { unlockVaultKey } from '../../lib/crypto/vaultCrypto';
import { LokBrandLogo } from '../branding/LokLogo';
import { HandDrawnKeySVG } from '../landing/SketchIllustrations';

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
  const [showForgotNote, setShowForgotNote] = useState(false);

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
          {/* Left: Hand-drawn key */}
          <div className="hidden lg:flex lg:col-span-6 justify-center">
            <HandDrawnKeySVG className="w-full max-w-[390px] h-auto" />
          </div>

          {/* Right: Open underline unlock form (NO card) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 mx-auto w-full max-w-md space-y-6"
          >
            <div className="space-y-2">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                WELCOME BACK
              </p>
              <h1 className="font-serif text-5xl leading-[0.96] text-[#171D30]">
                Unlock
                <br />
                your vault.
              </h1>
              <p className="pt-1 text-sm text-[#5E657A]">
                Enter your vault passphrase to continue.
              </p>
              <p className="text-xs text-[#5E657A]">
                {userName}
                {userEmail ? ` · ${userEmail}` : ''}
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

            <form onSubmit={handleUnlock} className="space-y-6">
              <div>
                <label
                  htmlFor="unlock-passphrase"
                  className="block text-[11px] font-medium text-[#304DA8]"
                >
                  Vault passphrase
                </label>
                <div className="mt-1.5 flex items-center gap-3 border-b-2 border-[#304DA8]/65 pb-2 focus-within:border-[#18213B]">
                  <input
                    id="unlock-passphrase"
                    type={showPassphrase ? 'text' : 'password'}
                    required
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    autoFocus
                    className="w-full bg-transparent font-mono text-base text-[#171D30] placeholder:text-[#5E657A]/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((v) => !v)}
                    className="shrink-0 text-xs font-medium text-[#304DA8] hover:text-[#18213B] cursor-pointer"
                  >
                    {showPassphrase ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={unlocking}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18213B] px-5 py-3 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {unlocking ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Deriving key...</span>
                  </>
                ) : (
                  <>
                    <span>Unlock vault</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="text-center space-y-2">
              <button
                type="button"
                onClick={() => setShowForgotNote((v) => !v)}
                className="text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
              >
                Forgot your passphrase?
              </button>

              {showForgotNote && (
                <p className="text-left text-xs leading-relaxed text-[#5E657A] border-t border-[#171D30]/12 pt-3">
                  Because LOK uses zero-knowledge client-side encryption, your passphrase is never
                  stored or sent to any server and cannot be reset. If you exported an encrypted{' '}
                  <span className="font-mono text-[#171D30]">.lok-backup.json</span> file, you can
                  import it into a new vault.
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
