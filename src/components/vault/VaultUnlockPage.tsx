import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Upload,
  ShieldCheck,
  Fingerprint,
  LockKeyhole,
} from 'lucide-react';
import type { VaultConfigRecord } from '../../types/vault';
import { unlockVaultKey } from '../../lib/crypto/vaultCrypto';
import {
  recoverVaultWithRecoveryKey,
  extractRecoveryKeyFromKit,
} from '../../lib/crypto/recoveryKey';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { useElapsedSeconds } from '../../hooks/useElapsedSeconds';
import { secondsUntil } from '../../lib/security/requestTiming';
import { passphraseSchema } from '../../lib/security/validation';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  ApiRequestError,
  computeClientSessionKeyHash,
  finalizeVaultRecoveryApi,
  requestOtpChallengeApi,
  resetVaultApi,
  verifyOtpChallengeApi,
} from '../../lib/supabase/sessionManager';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { hasDeviceRecovery, recoverWithDevice, removeDeviceRecovery } from '../../lib/crypto/deviceRecovery';
import { ThemeToggle } from '../ThemeToggle';
import { useFreshActionAuthorization } from './FreshActionAuthorization';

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
  const fresh = useFreshActionAuthorization();
  const [mode, setMode] = useState<UnlockMode>('unlock');
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Recovery OTP workflow state
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [challengeExpiresAt, setChallengeExpiresAt] = useState(0);
  const [authorizationExpiresAt, setAuthorizationExpiresAt] = useState(0);
  const [clock, setClock] = useState(Date.now);
  const cooldownSec = secondsUntil(cooldownUntil, clock);
  const challengeExpired = Boolean(challengeId) && secondsUntil(challengeExpiresAt, clock) === 0;
  const otpBusyRef = useRef(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const otpElapsed = useElapsedSeconds(sendingOtp || verifyingOtp);
  const [recoveryAuthToken, setRecoveryAuthToken] = useState<string | null>(null);

  // Recovery Key + New Passphrase state
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmNewPassphrase, setConfirmNewPassphrase] = useState('');
  const [kitFileName, setKitFileName] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [deviceVerified, setDeviceVerified] = useState(false);
  const deviceAvailable = hasDeviceRecovery(config);
  const handleDeviceRecovery = async () => {
    setError(null); setDeviceBusy(true);
    try { const key = await recoverWithDevice(config); setRecoveryKeyInput(key); setDeviceVerified(true); setKitFileName(''); }
    catch { setError('Device verification failed or was cancelled. Retry or use an offline backup.'); }
    finally { setDeviceBusy(false); }
  };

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
    if (!cooldownUntil && !challengeExpiresAt && !authorizationExpiresAt) return;
    const tick = () => setClock(Date.now());
    tick();
    const t = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [cooldownUntil, challengeExpiresAt, authorizationExpiresAt]);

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
    if (otpBusyRef.current || secondsUntil(cooldownUntil) > 0) return;
    otpBusyRef.current = true;
    setError(null);
    setInfoMsg(null);
    setChallengeId(null);
    setChallengeExpiresAt(0);
    setOtpCode('');
    setSendingOtp(true);
    const startedAt = performance.now();
    try {
      const supabase = getSupabaseClient();
      const sessionRes = supabase ? await supabase.auth.getSession() : null;
      const accessToken = sessionRes?.data.session?.access_token;
      if (!accessToken) throw new Error('Active session required. Please sign in again.');
      const result = await requestOtpChallengeApi(accessToken, 'vault_recovery');
      const now = Date.now();
      const expires = Date.parse(result.expiresAt);
      if (!result.challengeId || !Number.isFinite(expires) || expires <= now) {
        throw new Error('The verification code has expired. Request a new one.');
      }
      setChallengeId(result.challengeId);
      setChallengeExpiresAt(expires);
      setCooldownUntil(now + Math.max(0, result.cooldownSeconds) * 1000);
      setClock(now);
      setInfoMsg(`Email service accepted the code request in ${((performance.now() - startedAt) / 1000).toFixed(1)}s. Check your inbox or spam folder.`);
    } catch (err) {
      if (err instanceof ApiRequestError && err.retryAfter) {
        const now = Date.now();
        setCooldownUntil(now + err.retryAfter * 1000);
        setClock(now);
      }
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      otpBusyRef.current = false;
      setSendingOtp(false);
    }
  };

  const handleVerifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpBusyRef.current) return;
    setError(null);
    setInfoMsg(null);
    if (!challengeId || secondsUntil(challengeExpiresAt) <= 0) {
      setError('Request a fresh 6-digit code first.');
      return;
    }
    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    otpBusyRef.current = true;
    setVerifyingOtp(true);
    try {
      const supabase = getSupabaseClient();
      const sessionRes = supabase ? await supabase.auth.getSession() : null;
      const accessToken = sessionRes?.data.session?.access_token;
      if (!accessToken) throw new Error('Active session expired. Sign in again.');
      const verified = await verifyOtpChallengeApi(accessToken, {
        challengeId,
        purpose: 'vault_recovery',
        code: cleanCode,
      });
      const expires = Date.parse(verified.expiresAt);
      if (!verified.authorizationToken || !Number.isFinite(expires) || expires <= Date.now()) {
        throw new Error('Verification expired. Request a fresh email code.');
      }
      setRecoveryAuthToken(verified.authorizationToken);
      setAuthorizationExpiresAt(expires);
      setChallengeId(null);
      setChallengeExpiresAt(0);
      setOtpCode('');
      setMode('forgot_key');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification code could not be verified.');
    } finally {
      otpBusyRef.current = false;
      setVerifyingOtp(false);
    }
  };

  const handleKitFile = async (file?: File) => {
    if (!file || deviceBusy || recovering) return;
    setError(null);
    setKitFileName('');
    setDeviceVerified(false);
    setRecoveryKeyInput('');
    try {
      if (file.size > 100_000) throw new Error('Recovery Kit file is too large.');
      setRecoveryKeyInput(extractRecoveryKeyFromKit(await file.text()));
      setKitFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the Recovery Kit.');
    }
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!recoveryAuthToken || secondsUntil(authorizationExpiresAt) <= 0) {
      setRecoveryAuthToken(null);
      setAuthorizationExpiresAt(0);
      setRecoveryKeyInput('');
      setDeviceVerified(false); setKitFileName('');
      setNewPassphrase(''); setConfirmNewPassphrase('');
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
      const authorizationToken = await fresh.authorize(accessToken, 'vault_reset');
      if (!authorizationToken) { setResetting(false); return; }
      await resetVaultApi(accessToken, 'RESET MY VAULT', authorizationToken);
      try { removeDeviceRecovery(config); } catch { /* Old record cannot restore a new vault. */ }
      onVaultReset?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset vault.');
      setResetting(false);
    }
  };

  return (
    <div className="lok-access lok-recovery min-h-screen bg-[#EAEAEA] dark:bg-[#171717] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      {fresh.dialog}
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
        <div className="lok-recovery-layout lok-centered-access">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lok-recovery-form mx-auto w-full max-w-md space-y-6"
          >
            {mode !== 'unlock' && (
              <button
                type="button"
                disabled={sendingOtp || verifyingOtp || recovering || deviceBusy || resetting}
                onClick={() => {
                  setMode('unlock');
                  setRecoveryKeyInput('');
                  setDeviceVerified(false);
                  setRecoveryAuthToken(null);
                  setAuthorizationExpiresAt(0);
                  setOtpCode(''); setNewPassphrase(''); setConfirmNewPassphrase('');
                  setKitFileName('');
                  setError(null);
                  setInfoMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to vault unlock</span>
              </button>
            )}

            {mode === 'unlock' && (
              <>
                <div className="lok-unlock-heading">
                  <div className="lok-access-orbit"><LockKeyhole size={30} strokeWidth={1.3} aria-hidden="true" /></div>
                  <h1 className="font-serif text-4xl leading-tight">Unlock your vault.</h1>
                  <p className="text-sm opacity-75">Enter your vault passphrase to continue.</p>
                  <div className="lok-account-pill"><span>{userName.slice(0,1).toUpperCase()}</span><div><strong>{userName}</strong>{userEmail && <small>{userEmail}</small>}</div></div>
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
                      className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                    >
                      Vault passphrase
                    </label>
                    <div className="lok-passphrase-field mt-1.5 flex items-center gap-3">
                      <input
                        id="unlock-passphrase"
                        autoComplete="current-password"
                        type={showPassphrase ? 'text' : 'password'}
                        required
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                        autoFocus
                        className="w-full bg-transparent font-mono text-base text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassphrase((v) => !v)}
                        className="shrink-0 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
                      >
                        {showPassphrase ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={unlocking}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors disabled:opacity-60 cursor-pointer"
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

                {deviceAvailable && <button type="button" disabled={unlocking} onClick={() => { setError(null); setMode('forgot_otp'); }} className="lok-device-action">
                  <Fingerprint size={22} aria-hidden="true" /><span>Forgot passphrase? Recover with this device</span>
                </button>}
                {deviceAvailable && <p className="text-xs opacity-70">Email verification, device PIN/fingerprint/face verification, then choose a new passphrase.</p>}
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('forgot_otp');
                    }}
                    className="font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                  >
                    {deviceAvailable ? 'Other recovery options' : 'Forgot your passphrase?'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode('reset_vault');
                    }}
                    className="text-[#535353] dark:text-[#BBBBBB] hover:text-[#B94A48] dark:hover:text-[#F87171] cursor-pointer"
                  >
                    Reset vault
                  </button>
                </div>
              </>
            )}

            {mode === 'forgot_otp' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                    PASSPHRASE RECOVERY
                  </p>
                  <h1 className="font-serif text-4xl leading-[0.98] text-[#090909] dark:text-[#FFFFFF]">
                    Verify your email.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    {hasRecoveryKey
                      ? (deviceAvailable ? 'Verify your email, then use the device passkey you enrolled. No extra recovery code to remember.' : 'Verify your email, then use a saved offline recovery key. Recovery with your device is only possible if you set it up beforehand.')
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
                  <div className="flex items-start gap-2 border-l-2 border-[#333333] dark:border-[#DDDDDD] pl-3 py-1 text-xs text-[#090909] dark:text-[#FFFFFF]">
                    <CheckCircle2 className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD] shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {!hasRecoveryKey ? (
                  <div className="space-y-4 border-t border-[#090909]/12 dark:border-white/14 pt-4 text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    <p>
                      <strong className="text-[#090909] dark:text-[#FFFFFF]">Available options:</strong>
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
                    <div className="flex items-center justify-between gap-4 border-t border-b border-[#090909]/12 dark:border-white/14 py-3 text-xs">
                      <div className="min-w-0">
                        <div className="text-[#535353] dark:text-[#BBBBBB]">Verified account email</div>
                        <div className="font-mono text-[#090909] dark:text-[#FFFFFF] truncate">
                          {userEmail || 'Signed-in account'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sendingOtp || verifyingOtp || cooldownSec > 0}
                        onClick={handleRequestRecoveryOtp}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {sendingOtp ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Mail className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>
                          {sendingOtp
                            ? (otpElapsed >= 5 ? `Sending… ${otpElapsed}s` : 'Sending…')
                            : cooldownSec > 0
                              ? `Resend (${cooldownSec}s)`
                              : challengeId
                                ? 'Resend code'
                                : 'Send 6-digit code'}
                        </span>
                      </button>
                    </div>

                    {sendingOtp && otpElapsed >= 5 && <p role="status" className="text-xs opacity-70">Waiting for the email service to accept delivery. Please do not request another code.</p>}
                    {challengeId && <p className="text-xs opacity-70">{challengeExpired ? 'Code expired. Request a fresh code.' : `Code expires in ${Math.floor(secondsUntil(challengeExpiresAt, clock) / 60)}:${String(secondsUntil(challengeExpiresAt, clock) % 60).padStart(2, '0')}`}</p>}
                    <form onSubmit={handleVerifyRecoveryOtp} className="space-y-4">
                      <div>
                        <label
                          htmlFor="recovery-otp-code"
                          className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                        >
                          6-digit email verification code
                        </label>
                        <input
                          id="recovery-otp-code"
                          name="lok-recovery-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          disabled={!challengeId || sendingOtp || verifyingOtp || challengeExpired}
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="mt-1.5 w-full bg-transparent border-b-2 border-[#333333]/65 dark:border-[#DDDDDD]/55 pb-2 font-mono text-xl tracking-[0.25em] text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/55 focus:border-[#090909] dark:focus:border-[#DDDDDD] focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={sendingOtp || verifyingOtp || !challengeId || challengeExpired || otpCode.length !== 6}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {verifyingOtp ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            <span>{otpElapsed >= 5 ? `Verifying code… ${otpElapsed}s` : 'Verifying code…'}</span>
                          </>
                        ) : (
                          <>
                            <span>Verify and continue</span>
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
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                    PASSPHRASE RECOVERY
                  </p>
                  <h1 className="font-serif text-4xl leading-[0.98] text-[#090909] dark:text-[#FFFFFF]">
                    Restore your vault.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    Confirm your recovery method, then choose a new passphrase. Your saved passwords and collections stay intact.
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

                {deviceAvailable && (
                  <button type="button" disabled={deviceBusy || deviceVerified || recovering} onClick={handleDeviceRecovery} className="lok-device-action">
                    <Fingerprint size={24} /><span>{deviceVerified ? 'Device verified' : deviceBusy ? 'Complete device verification…' : 'Recover with this device'}</span>
                  </button>
                )}
                {!deviceVerified && <details open={!deviceAvailable || undefined} className="space-y-4">
                  <summary className="text-sm cursor-pointer">Use an offline backup</summary>
                <label className="lok-kit-upload">
                  <Upload size={22} aria-hidden="true" />
                  <span><strong>{kitFileName ? 'Recovery Kit selected' : 'Upload Recovery Kit'}</strong><small>{kitFileName || 'Choose the backup file you saved earlier (.txt or .html)'}</small></span>
                  <input aria-label="Upload Recovery Kit" type="file" disabled={deviceBusy || recovering} accept=".txt,.html,text/plain,text/html" className="sr-only" onChange={(e) => { void handleKitFile(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                <div>
                  <label
                    htmlFor="recovery-key-input"
                    className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                  >
                    Or paste the key from your offline backup
                  </label>
                  <div className="mt-1 flex items-center gap-2 border-b-2 border-[#333333]/65 dark:border-[#DDDDDD]/55 pb-2 focus-within:border-[#090909] dark:focus-within:border-[#DDDDDD]">
                    <KeyRound className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD] shrink-0" aria-hidden="true" />
                    <input
                      id="recovery-key-input"
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={deviceBusy || recovering}
                      required={!deviceVerified}
                      value={deviceVerified ? '' : recoveryKeyInput}
                      onChange={(e) => { setRecoveryKeyInput(e.target.value); setDeviceVerified(false); setKitFileName(''); }}
                      placeholder="LOK-...."
                      className="w-full bg-transparent font-mono text-xs text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/60 focus:outline-none"
                    />
                  </div>
                </div>

                </details>}
                <p className="text-xs opacity-70">You do not need to memorize the recovery key. Email verification alone cannot decrypt your vault. If you have no enrolled device, recovery key, or passphrase, your encrypted data cannot be restored.</p>

                <div>
                  <label
                    htmlFor="recovery-new-passphrase"
                    className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                  >
                    New vault passphrase (min 10 characters)
                  </label>
                  <input
                    id="recovery-new-passphrase"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={newPassphrase}
                    onChange={(e) => setNewPassphrase(e.target.value)}
                    className="mt-1 w-full bg-transparent border-b border-[#090909]/25 dark:border-white/25 pb-2 font-mono text-sm text-[#090909] dark:text-[#FFFFFF] focus:border-[#333333] dark:focus:border-[#DDDDDD] focus:outline-none"
                  />
                  {newPassphrase && (
                    <div className="mt-1.5 flex justify-between text-[11px] text-[#535353] dark:text-[#BBBBBB]">
                      <span>{newStrength.label}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="recovery-confirm-passphrase"
                    className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
                  >
                    Confirm new vault passphrase
                  </label>
                  <input
                    id="recovery-confirm-passphrase"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmNewPassphrase}
                    onChange={(e) => setConfirmNewPassphrase(e.target.value)}
                    className="mt-1 w-full bg-transparent border-b border-[#090909]/25 dark:border-white/25 pb-2 font-mono text-sm text-[#090909] dark:text-[#FFFFFF] focus:border-[#333333] dark:focus:border-[#DDDDDD] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={recovering || deviceBusy || !recoveryKeyInput}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors disabled:opacity-55 cursor-pointer"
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
                  <h1 className="font-serif text-4xl leading-[0.98] text-[#090909] dark:text-[#FFFFFF]">
                    Reset your encrypted vault.
                  </h1>
                  <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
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

                <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#090909] dark:text-[#FFFFFF] cursor-pointer">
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
                    className="mt-1 w-full bg-transparent border-b-2 border-[#B94A48]/60 dark:border-[#F87171]/60 pb-2 font-mono text-sm text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/55 focus:border-[#B94A48] dark:focus:border-[#F87171] focus:outline-none"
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
