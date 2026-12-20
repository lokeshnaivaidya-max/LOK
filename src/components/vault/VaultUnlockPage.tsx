import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
} from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { unlockVaultKey } from '../../lib/crypto/vaultCrypto';
import {
  recoverVaultWithRecoveryKey,
  verifyRecoveryKeyForConfig,
} from '../../lib/crypto/recoveryKey';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { passphraseSchema } from '../../lib/security/validation';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  computeClientSessionKeyHash,
  finalizeVaultRecoveryApi,
  requestOtpChallengeApi,
  resetVaultApi,
  verifyOtpChallengeApi,
} from '../../lib/supabase/sessionManager';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { VaultArt } from './VaultArt';
import { ThemeToggle } from '../ThemeToggle';

interface VaultUnlockPageProps {
  config: VaultConfigRecord;
  userName: string;
  userEmail?: string;
  onUnlock: (vek: CryptoKey, updatedConfig?: VaultConfigRecord) => void;
  onVaultReset?: () => void;
  onSignOut: () => void;
}

type UnlockMode = 'unlock' | 'forgot_otp' | 'forgot_key' | 'reset_vault';

export const VaultUnlockPage: React.FC<VaultUnlockPageProps> = ({
  config,
  userName,
  userEmail,
  onUnlock,
  onVaultReset,
  onSignOut,
}) => {
  const [mode, setMode] = useState<UnlockMode>('unlock');
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Recovery OTP workflow state
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [recoveryAuthToken, setRecoveryAuthToken] = useState<string | null>(null);

  // Recovery Key + New Passphrase state
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmNewPassphrase, setConfirmNewPassphrase] = useState('');
  const [recovering, setRecovering] = useState(false);

  // Destructive vault reset state
  const [resetPhrase, setResetPhrase] = useState('');
  const [resetAck, setResetAck] = useState(false);
  const [resetting, setResetting] = useState(false);

  const hasRecoveryKey = Boolean(
    config.recoveryWrappedVek && config.recoveryWrapIv && config.recoveryKdfSalt
  );

  const newStrength = useMemo(
    () => estimatePasswordStrength(newPassphrase),
    [newPassphrase]
  );

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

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

  const handleRequestRecoveryOtp = async () => {
    setError(null);
    setInfoMsg(null);
    const supabase = getSupabaseClient();
    const sessionRes = supabase ? await supabase.auth.getSession() : null;
    const accessToken = sessionRes?.data.session?.access_token;
    if (!accessToken) {
      setError('Active session required. Please sign in again.');
      return;
    }

    setSendingOtp(true);
    try {
      const result = await requestOtpChallengeApi(accessToken, 'vault_recovery');
      setChallengeId(result.challengeId);
      setCooldownSec(result.cooldownSeconds);
      setInfoMsg(
        `Sent a 6-digit verification code to ${userEmail || 'your verified account email'}. Expires in ${result.expiresInMinutes} minutes.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (!challengeId) {
      setError('Request a 6-digit email verification code first.');
      return;
    }

    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }

    const supabase = getSupabaseClient();
    const sessionRes = supabase ? await supabase.auth.getSession() : null;
    const accessToken = sessionRes?.data.session?.access_token;
    if (!accessToken) {
      setError('Active session expired. Sign in again.');
      return;
    }

    setVerifyingOtp(true);
    try {
      const verified = await verifyOtpChallengeApi(accessToken, {
        challengeId,
        purpose: 'vault_recovery',
        code: cleanCode,
      });
      setRecoveryAuthToken(verified.authorizationToken);
      setOtpCode('');
      setMode('forgot_key');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification code could not be verified.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!recoveryAuthToken) {
      setError('Email verification expired. Start recovery verification again.');
      setMode('forgot_otp');
      return;
    }

    const parsed = passphraseSchema.safeParse(newPassphrase);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'New passphrase must be at least 10 characters.');
      return;
    }
    if (newPassphrase !== confirmNewPassphrase) {
      setError('New passphrase confirmation does not match.');
      return;
    }

    setRecovering(true);
    try {
      const supabase = getSupabaseClient();
      const sessionRes = supabase ? await supabase.auth.getSession() : null;
      const session = sessionRes?.data.session;
      if (!session?.access_token) {
        setError('Active session expired. Sign in again to complete recovery.');
        return;
      }

      await verifyRecoveryKeyForConfig(recoveryKeyInput, config);
      const { config: updatedConfig, vek: newVek } = await recoverVaultWithRecoveryKey(
        recoveryKeyInput,
        newPassphrase,
        config
      );

      const currentSessionKeyHash = await computeClientSessionKeyHash(session).catch(
        () => undefined
      );

      // Atomic server-side recovery: validates & consumes OTP authorization, updates vault_configs,
      // revokes other sessions, logs events, and dispatches security alert strictly together.
      const result = await finalizeVaultRecoveryApi(session.access_token, {
        authorizationToken: recoveryAuthToken,
        currentSessionKeyHash,
        expectedUpdatedAt: config.updatedAt,
        kdfAlgorithm: updatedConfig.kdfAlgorithm,
        kdfIterations: updatedConfig.kdfIterations,
        kdfSalt: updatedConfig.kdfSalt,
        wrappedVek: updatedConfig.wrappedVek,
        wrapIv: updatedConfig.wrapIv,
        encryptionVersion: updatedConfig.encryptionVersion,
      });

      setRecoveryKeyInput('');
      setNewPassphrase('');
      setConfirmNewPassphrase('');
      setRecoveryAuthToken(null);
      onUnlock(newVek, result.config);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to unwrap vault key. Verify your Personal Recovery Key.'
      );
    } finally {
      setRecovering(false);
    }
  };

  const handleResetVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (resetPhrase !== 'RESET MY VAULT' || !resetAck) {
      setError('Confirm both the checkbox and exact phrase RESET MY VAULT.');
      return;
    }

    const supabase = getSupabaseClient();
    const sessionRes = supabase ? await supabase.auth.getSession() : null;
    const accessToken = sessionRes?.data.session?.access_token;
    if (!accessToken) {
      setError('Active session required. Please sign in again.');
      return;
    }

    setResetting(true);
    try {
      await resetVaultApi(accessToken, 'RESET MY VAULT');
      onVaultReset?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset vault.');
      setResetting(false);
    }
  };

  return (
    <div className="lok-access min-h-screen bg-[#DEE3FF] dark:bg-[#131620] text-[#171D30] dark:text-[#F4F4F5] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5 lg:px-8">
        <LokBrandLogo size="sm" />
        <div className="ml-auto mr-5"><ThemeToggle /></div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <span>Sign out</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-6 py-10 lg:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="hidden lg:flex lg:col-span-6 justify-center">
            <VaultArt />
          </div>

          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 mx-auto w-full max-w-md space-y-6"
          >
            {mode !== 'unlock' && (
              <button
                type="button"
                onClick={() => {
                  setMode('unlock');
                  setError(null);
                  setInfoMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to vault unlock</span>
              </button>
            )}

            {mode === 'unlock' && (
              <>
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                    WELCOME BACK
                  </p>
                  <h1 className="font-serif text-5xl leading-[0.96] text-[#171D30] dark:text-[#F4F4F5]">
                    Unlock
                    <br />
                    your vault.
                  </h1>
                  <p className="pt-1 text-sm text-[#5E657A] dark:text-[#A1A1AA]">
                    Enter your vault passphrase to continue.
                  </p>
                  <p className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">
                    {userName}
                    {userEmail ? ` · ${userEmail}` : ''}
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

                <form onSubmit={handleUnlock} className="space-y-6">
                  <div>
                    <label
                      htmlFor="unlock-passphrase"
                      className="block text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]"
                    >
                      Vault passphrase
                    </label>
                    <div className="mt-1.5 flex items-center gap-3 border-b-2 border-[#304DA8]/65 dark:border-[#8FA6FF]/55 pb-2 focus-within:border-[#18213B] dark:focus-within:border-[#8FA6FF]">
                      <input
                        id="unlock-passphrase"
                        type={showPassphrase ? 'text' : 'password'}
                        required
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                        autoFocus
                        className="w-full bg-transparent font-mono text-base text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/60 dark:placeholder:text-[#A1A1AA]/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassphrase((v) => !v)}
                        className="shrink-0 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:text-[#18213B] dark:hover:text-[#F4F4F5] cursor-pointer"
                      >
                        {showPassphrase ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={unlocking}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-3 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {unlocking ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Unlocking vault...</span>
                      </>
                    ) : (
                      <>
                        <span>Unlock vault</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('forgot_otp');
                    }}
                    className="font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                  >
                    Forgot your passphrase?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('reset_vault');
                    }}
                    className="text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#B94A48] dark:hover:text-[#F87171] cursor-pointer"
                  >
                    Reset vault
                  </button>
                </div>
              </>
            )}

            {mode === 'forgot_otp' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                    PASSPHRASE RECOVERY · STEP 1 OF 2
                  </p>
                  <h1 className="font-serif text-4xl leading-[0.98] text-[#171D30] dark:text-[#F4F4F5]">
                    Verify your email first.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                    {hasRecoveryKey
                      ? 'We send a 6-digit verification code to your email before you unlock your vault on this device using your Personal Recovery Key. Email verification alone never unlocks your vault.'
                      : 'This vault does not have a Personal Recovery Key set up. Because your passphrase never leaves your device, an email verification code alone cannot unlock this vault.'}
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

                {infoMsg && (
                  <div className="flex items-start gap-2 border-l-2 border-[#304DA8] dark:border-[#8FA6FF] pl-3 py-1 text-xs text-[#171D30] dark:text-[#F4F4F5]">
                    <CheckCircle2 className="h-4 w-4 text-[#304DA8] dark:text-[#8FA6FF] shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {!hasRecoveryKey ? (
                  <div className="space-y-4 border-t border-[#171D30]/12 dark:border-white/14 pt-4 text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                    <p>
                      <strong className="text-[#171D30] dark:text-[#F4F4F5]">Available options:</strong>
                    </p>
                    <ul className="list-disc pl-4 space-y-1.5">
                      <li>
                        Try alternative passphrases you may have chosen during initial setup.
                      </li>
                      <li>
                        If you saved an encrypted LOK backup file, you can reset your cloud vault and import the backup inside Settings.
                      </li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => setMode('reset_vault')}
                      className="inline-flex items-center gap-1.5 font-medium text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer pt-1"
                    >
                      <span>Proceed to Vault Reset</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4 border-t border-b border-[#171D30]/12 dark:border-white/14 py-3 text-xs">
                      <div className="min-w-0">
                        <div className="text-[#5E657A] dark:text-[#A1A1AA]">Verified account email</div>
                        <div className="font-mono text-[#171D30] dark:text-[#F4F4F5] truncate">
                          {userEmail || 'Signed-in account'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sendingOtp || cooldownSec > 0}
                        onClick={handleRequestRecoveryOtp}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-3.5 py-2 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {sendingOtp
                            ? 'Sending...'
                            : cooldownSec > 0
                              ? `Resend (${cooldownSec}s)`
                              : challengeId
                                ? 'Resend code'
                                : 'Send 6-digit code'}
                        </span>
                      </button>
                    </div>

                    <form onSubmit={handleVerifyRecoveryOtp} className="space-y-4">
                      <div>
                        <label
                          htmlFor="recovery-otp-code"
                          className="block text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]"
                        >
                          6-digit email verification code
                        </label>
                        <input
                          id="recovery-otp-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="mt-1.5 w-full bg-transparent border-b-2 border-[#304DA8]/65 dark:border-[#8FA6FF]/55 pb-2 font-mono text-xl tracking-[0.25em] text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/60 dark:placeholder:text-[#A1A1AA]/55 focus:border-[#18213B] dark:focus:border-[#8FA6FF] focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={verifyingOtp || !challengeId || otpCode.length !== 6}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-3 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {verifyingOtp ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            <span>Verifying code...</span>
                          </>
                        ) : (
                          <>
                            <span>Verify &amp; continue to Recovery Key</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}

            {mode === 'forgot_key' && (
              <form onSubmit={handleCompleteRecovery} className="space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                    PASSPHRASE RECOVERY · STEP 2 OF 2
                  </p>
                  <h1 className="font-serif text-4xl leading-[0.98] text-[#171D30] dark:text-[#F4F4F5]">
                    Recover with your Recovery Key.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                    All existing saved passwords and collections will be preserved intact.
                    {config.recoveryKeyFingerprint
                      ? ` Recovery key ID: ${config.recoveryKeyFingerprint}`
                      : ''}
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

                <div>
                  <label
                    htmlFor="recovery-key-input"
                    className="block text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]"
                  >
                    Personal Recovery Key (LOK-XXXX-...)
                  </label>
                  <div className="mt-1 flex items-center gap-2 border-b-2 border-[#304DA8]/65 dark:border-[#8FA6FF]/55 pb-2 focus-within:border-[#18213B] dark:focus-within:border-[#8FA6FF]">
                    <KeyRound className="h-3.5 w-3.5 text-[#304DA8] dark:text-[#8FA6FF] shrink-0" aria-hidden="true" />
                    <input
                      id="recovery-key-input"
                      type="text"
                      required
                      value={recoveryKeyInput}
                      onChange={(e) => setRecoveryKeyInput(e.target.value)}
                      placeholder="LOK-...."
                      className="w-full bg-transparent font-mono text-xs text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/60 dark:placeholder:text-[#A1A1AA]/60 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="recovery-new-passphrase"
                    className="block text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]"
                  >
                    New vault passphrase (min 10 characters)
                  </label>
                  <input
                    id="recovery-new-passphrase"
                    type="password"
                    required
                    minLength={10}
                    value={newPassphrase}
                    onChange={(e) => setNewPassphrase(e.target.value)}
                    className="mt-1 w-full bg-transparent border-b border-[#171D30]/25 dark:border-white/25 pb-2 font-mono text-sm text-[#171D30] dark:text-[#F4F4F5] focus:border-[#304DA8] dark:focus:border-[#8FA6FF] focus:outline-none"
                  />
                  {newPassphrase && (
                    <div className="mt-1.5 flex justify-between text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
                      <span>{newStrength.label}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="recovery-confirm-passphrase"
                    className="block text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF]"
                  >
                    Confirm new vault passphrase
                  </label>
                  <input
                    id="recovery-confirm-passphrase"
                    type="password"
                    required
                    value={confirmNewPassphrase}
                    onChange={(e) => setConfirmNewPassphrase(e.target.value)}
                    className="mt-1 w-full bg-transparent border-b border-[#171D30]/25 dark:border-white/25 pb-2 font-mono text-sm text-[#171D30] dark:text-[#F4F4F5] focus:border-[#304DA8] dark:focus:border-[#8FA6FF] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={recovering}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-3 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors disabled:opacity-55 cursor-pointer"
                >
                  {recovering ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Updating vault passphrase...</span>
                    </>
                  ) : (
                    <>
                      <span>Set new passphrase &amp; unlock vault</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {mode === 'reset_vault' && (
              <form onSubmit={handleResetVault} className="space-y-5">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.16em] uppercase text-[#B94A48] dark:text-[#F87171]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>DESTRUCTIVE VAULT RESET</span>
                  </div>
                  <h1 className="font-serif text-4xl leading-[0.98] text-[#171D30] dark:text-[#F4F4F5]">
                    Reset your encrypted vault.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                    Resetting permanently deletes all saved items, custom collections, and recovery
                    settings currently stored in your vault while keeping your Google/GitHub sign-in
                    intact so you can start fresh or import an encrypted backup.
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

                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#171D30] dark:text-[#F4F4F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetAck}
                    onChange={(e) => setResetAck(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#B94A48]"
                  />
                  <span>
                    I understand all saved items stored in my cloud vault will be permanently erased
                    and cannot be undone.
                  </span>
                </label>

                <div>
                  <label
                    htmlFor="reset-phrase-input"
                    className="block text-[11px] font-medium text-[#B94A48] dark:text-[#F87171]"
                  >
                    Type RESET MY VAULT to confirm
                  </label>
                  <input
                    id="reset-phrase-input"
                    type="text"
                    required
                    value={resetPhrase}
                    onChange={(e) => setResetPhrase(e.target.value)}
                    placeholder="RESET MY VAULT"
                    className="mt-1 w-full bg-transparent border-b-2 border-[#B94A48]/60 dark:border-[#F87171]/60 pb-2 font-mono text-sm text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A]/60 dark:placeholder:text-[#A1A1AA]/55 focus:border-[#B94A48] dark:focus:border-[#F87171] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={resetting || resetPhrase !== 'RESET MY VAULT' || !resetAck}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#B94A48] px-5 py-3 text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
                >
                  {resetting ? 'Resetting encrypted vault...' : 'Permanently reset vault'}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
};
