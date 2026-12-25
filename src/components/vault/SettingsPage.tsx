import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  KeyRound,
  Laptop,
  Loader2,
  Mail,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CustomCollection,
  EncryptedBackupFile,
  SecurityEventRecord,
  UserPreferences,
  UserSessionRecord,
  VaultConfigRecord,
  VaultItem,
} from '../../types/vault';
import {
  exportEncryptedBackup,
  importEncryptedBackup,
  rotateVaultPassphrase,
} from '../../lib/crypto/vaultCrypto';
import {
  enrollOrRotateRecoveryKey,
  revokeRecoveryKey,
} from '../../lib/crypto/recoveryKey';
import { passphraseSchema } from '../../lib/security/validation';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  deleteAccountPermanentlyApi,
  dispatchClientSecurityEmail,
  requestOtpChallengeApi,
  resetVaultApi,
  updateVaultConfigApi,
  verifyOtpChallengeApi,
} from '../../lib/supabase/sessionManager';
import {
  logNonSensitiveSecurityEvent,
  revokeOtherUserSessionsRpc,
  saveUserPreferences,
} from '../../lib/supabase/vaultSync';
import { useTheme } from '../../hooks/useTheme';
import { useShortcutPlatform } from '../../hooks/useKeyboardShortcuts';
import { formatShortcutKeys, type ShortcutActionId } from '../../lib/keyboard/shortcuts';
import { InstallAppButton } from '../install/InstallAppButton';
import { ThemeToggle } from '../ThemeToggle';
import { hasDeviceRecovery, removeDeviceRecovery } from '../../lib/crypto/deviceRecovery';
import { RecoveryKitSheet } from './RecoveryKitModal';
import { AccountPasskeySettings } from './AccountPasskeySettings';
import { useFreshActionAuthorization } from './FreshActionAuthorization';

export type SettingsTab = 'profile' | 'appearance' | 'security' | 'sessions' | 'backups';

export interface SettingsFactorItem {
  id: string;
  friendlyName?: string;
  createdAt?: string;
}

export interface SettingsViewProps {
  userId: string;
  userDisplay: {
    name: string;
    email?: string;
    providerLabel: string;
    emailVerified?: boolean;
  };
  config: VaultConfigRecord;
  items: VaultItem[];
  collections: CustomCollection[];
  preferences: UserPreferences;
  sessions?: UserSessionRecord[];
  currentSessionKeyHash?: string;
  securityEvents?: SecurityEventRecord[];
  mfaFactors?: SettingsFactorItem[];
  initialTab?: SettingsTab;
  onTabChange?: (tab: SettingsTab) => void;
  onUpdatePreferences: (next: UserPreferences) => void;
  onRotateConfig: (nextConfig: VaultConfigRecord, nextVek: CryptoKey) => void;
  onImportItems: (
    importedItems: VaultItem[],
    importedCollections: CustomCollection[]
  ) => Promise<void>;
  onRefreshSecurityState?: () => Promise<void>;
  onOpenPasswordImport?: () => void;
  onOpenShortcuts?: () => void;
  onVaultDeleted: () => void;
  onAccountDeleted?: () => void;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userId,
  userDisplay,
  config,
  items,
  collections,
  preferences,
  sessions = [],
  currentSessionKeyHash,
  securityEvents = [],
  mfaFactors = [],
  initialTab = 'security',
  onTabChange,
  onUpdatePreferences,
  onRotateConfig,
  onImportItems,
  onRefreshSecurityState,
  onOpenPasswordImport,
  onOpenShortcuts,
  onVaultDeleted,
  onAccountDeleted,
  onSignOut,
}) => {
  const { preference: themePref, resolvedTheme, setPreference: setThemePref } = useTheme();
  const shortcutPlatform = useShortcutPlatform();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const prevInitialTabRef = useRef<SettingsTab>(initialTab);
  useEffect(() => {
    if (prevInitialTabRef.current === initialTab) return;
    prevInitialTabRef.current = initialTab;
    setActiveTab(initialTab);
  }, [initialTab]);

  // Passphrase rotation
  const [showRotateForm, setShowRotateForm] = useState(false);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [rotating, setRotating] = useState(false);

  // Personal Recovery Kit management
  const [recoveryPanelMode, setRecoveryPanelMode] = useState<'none' | 'create_or_rotate' | 'revoke'>(
    'none'
  );
  const [recoveryPassphrase, setRecoveryPassphrase] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [freshRecoveryKit, setFreshRecoveryKit] = useState<{
    recoveryKey: string;
    fingerprint: string;
    generatedAtIso: string;
  } | null>(null);

  // TOTP MFA management
  const [mfaEnrolling, setMfaEnrolling] = useState<{
    factorId: string;
    qrDataUri: string;
    secret: string;
    friendlyName: string;
  } | null>(null);
  const [mfaFriendlyName, setMfaFriendlyName] = useState('Authenticator App');
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [unenrollTargetId, setUnenrollTargetId] = useState<string | null>(null);
  const [unenrollCode, setUnenrollCode] = useState('');

  // Backup export/import
  const [showExportForm, setShowExportForm] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importFileText, setImportFileText] = useState<string | null>(null);

  // Vault deletion
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingVault, setDeletingVault] = useState(false);

  // Permanent account deletion (OTP verified)
  const [showAccountDelete, setShowAccountDelete] = useState(false);
  const [acctDeleteChallengeId, setAcctDeleteChallengeId] = useState<string | null>(null);
  const [acctDeleteOtp, setAcctDeleteOtp] = useState('');
  const [acctDeleteAuthToken, setAcctDeleteAuthToken] = useState<string | null>(null);
  const [acctDeletePhrase, setAcctDeletePhrase] = useState('');
  const [acctDeleteBusy, setAcctDeleteBusy] = useState(false);

  // Sessions
  const [revokingSessions, setRevokingSessions] = useState(false);

  const hasRecoveryKey = Boolean(
    config.recoveryWrappedVek && config.recoveryWrapIv && config.recoveryKdfSalt
  );

  const fresh = useFreshActionAuthorization();

  const getAccessToken = async (): Promise<string | null> => {
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const handleSavePrefs = async (next: UserPreferences) => {
    setErrorMessage(null);
    setThemePref(next.theme);
    onUpdatePreferences(next);
    try {
      await saveUserPreferences(userId, next);
      setStatusMessage('Preferences saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save preferences.');
    }
  };

  const handleRotatePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const parsed = passphraseSchema.safeParse(newPass);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'New passphrase is too short.');
      return;
    }
    if (newPass !== confirmNewPass) {
      setErrorMessage('New passphrase confirmation does not match.');
      return;
    }

    setRotating(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        setErrorMessage('Active authentication session required.');
        return;
      }

      const { config: nextConfig, vek } = await rotateVaultPassphrase(
        currentPass,
        newPass,
        config
      );
      const authorizationToken = await fresh.authorize(token, 'passphrase_rotate');
      if (!authorizationToken) return;
      const saved = await updateVaultConfigApi(token, {
        action: 'passphrase_rotate', authorizationToken,
        expectedUpdatedAt: config.updatedAt,
        kdfAlgorithm: nextConfig.kdfAlgorithm,
        kdfIterations: nextConfig.kdfIterations,
        kdfSalt: nextConfig.kdfSalt,
        wrappedVek: nextConfig.wrappedVek,
        wrapIv: nextConfig.wrapIv,
        encryptionVersion: nextConfig.encryptionVersion,
      });

      onRotateConfig(saved, vek);
      setCurrentPass('');
      setNewPass('');
      setConfirmNewPass('');
      setShowRotateForm(false);
      setStatusMessage('Vault passphrase rotated successfully.');
      await onRefreshSecurityState?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to verify current passphrase.'
      );
    } finally {
      setRotating(false);
    }
  };

  const handleCreateOrRotateRecoveryKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!recoveryPassphrase) return;

    setRecoveryBusy(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        setErrorMessage('Active authentication session required.');
        return;
      }

      const { config: updatedConfig, recoveryKey, vek } = await enrollOrRotateRecoveryKey(
        recoveryPassphrase,
        config
      );
      const authorizationToken = await fresh.authorize(token, 'recovery_key_manage');
      if (!authorizationToken) return;
      const saved = await updateVaultConfigApi(token, {
        authorizationToken,
        action: hasRecoveryKey ? 'recovery_key_rotate' : 'recovery_key_enroll',
        expectedUpdatedAt: config.updatedAt,
        recoveryWrappedVek: updatedConfig.recoveryWrappedVek!,
        recoveryWrapIv: updatedConfig.recoveryWrapIv!,
        recoveryKdfSalt: updatedConfig.recoveryKdfSalt!,
        recoveryKeyFingerprint: updatedConfig.recoveryKeyFingerprint!,
        recoveryKeyVersion: updatedConfig.recoveryKeyVersion ?? 1,
      });
      onRotateConfig(saved, vek);

      setRecoveryPassphrase('');
      setRecoveryPanelMode('none');
      setFreshRecoveryKit({
        recoveryKey,
        fingerprint: saved.recoveryKeyFingerprint || 'LOK-RECOVERY',
        generatedAtIso: saved.recoveryRotatedAt || new Date().toISOString(),
      });
      await onRefreshSecurityState?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to verify current vault passphrase for Recovery Key update.'
      );
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleRevokeRecoveryKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!recoveryPassphrase) return;

    setRecoveryBusy(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        setErrorMessage('Active authentication session required.');
        return;
      }

      const { vek } = await revokeRecoveryKey(recoveryPassphrase, config);
      const authorizationToken = await fresh.authorize(token, 'recovery_key_manage');
      if (!authorizationToken) return;
      const saved = await updateVaultConfigApi(token, {
        action: 'recovery_key_revoke', authorizationToken,
        expectedUpdatedAt: config.updatedAt,
      });
      onRotateConfig(saved, vek);

      setRecoveryPassphrase('');
      setRecoveryPanelMode('none');
      setStatusMessage('Personal Recovery Key revoked.');
      await onRefreshSecurityState?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to verify vault passphrase.'
      );
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleStartMfaEnroll = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMessage('Authentication service is temporarily unavailable.');
      return;
    }

    setMfaBusy(true);
    try {
      const label = mfaFriendlyName.trim() || `Authenticator ${mfaFactors.length + 1}`;
      const uniqueLabel = mfaFactors.some((f) => f.friendlyName === label)
        ? `${label} (${mfaFactors.length + 1})`
        : label;

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: uniqueLabel,
      });
      if (error || !data) {
        throw new Error(error?.message || 'Unable to start TOTP authenticator enrollment.');
      }

      const svg = await QRCode.toString(data.totp.uri, {
        type: 'svg',
        margin: 1,
        width: 184,
        color: {
          dark: '#090909',
          light: '#FFFFFF',
        },
      });
      const qrDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
      setMfaEnrolling({
        factorId: data.id,
        qrDataUri,
        secret: data.totp.secret,
        friendlyName: uniqueLabel,
      });
      setMfaVerifyCode('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to start two-factor setup.'
      );
    } finally {
      setMfaBusy(false);
    }
  };

  const verifyTotpFactor = async (factorId: string, normalizedCode: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({ factorId });
    if (chErr || !challenge) {
      throw new Error(chErr?.message || 'Unable to verify authenticator code.');
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: normalizedCode,
    });
    if (verErr) {
      throw new Error(verErr.message || 'Invalid authenticator code.');
    }
    return supabase;
  };

  const handleVerifyMfaEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaEnrolling) return;
    setErrorMessage(null);

    const normalized = mfaVerifyCode.replace(/\D/g, '');
    if (normalized.length !== 6) {
      setErrorMessage('Enter the 6-digit code generated by your authenticator app.');
      return;
    }

    setMfaBusy(true);
    try {
      const verifiedClient = await verifyTotpFactor(mfaEnrolling.factorId, normalized);
      if (!verifiedClient) return;

      await logNonSensitiveSecurityEvent(userId, 'mfa_enabled', {
        eventSummary: `Two-factor authenticator enrolled (${mfaEnrolling.friendlyName}).`,
      }).catch(() => {});

      const token = await getAccessToken();
      if (token) {
        void dispatchClientSecurityEmail(token, {
          template: 'security_alert',
          eventKey: 'mfa_enabled',
        });
      }

      setMfaEnrolling(null);
      setMfaVerifyCode('');
      setStatusMessage('Two-factor authentication enabled for your account.');
      await onRefreshSecurityState?.();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to verify authenticator.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleCancelMfaEnroll = async () => {
    if (mfaEnrolling) {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.auth.mfa.unenroll({ factorId: mfaEnrolling.factorId }).catch(() => {});
      }
    }
    setMfaEnrolling(null);
    setMfaVerifyCode('');
  };

  const handleUnenrollMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unenrollTargetId) return;
    setErrorMessage(null);

    const normalized = unenrollCode.replace(/\D/g, '');
    if (normalized.length !== 6) {
      setErrorMessage('Enter a current 6-digit authenticator code to remove this factor.');
      return;
    }

    setMfaBusy(true);
    try {
      const supabase = await verifyTotpFactor(unenrollTargetId, normalized);
      if (!supabase) return;

      const { error: unErr } = await supabase.auth.mfa.unenroll({ factorId: unenrollTargetId });
      if (unErr) {
        throw new Error(unErr.message || 'Unable to remove authenticator.');
      }

      await logNonSensitiveSecurityEvent(userId, 'mfa_disabled', {
        eventSummary: 'Two-factor authenticator removed from account.',
      }).catch(() => {});

      const token = await getAccessToken();
      if (token) {
        void dispatchClientSecurityEmail(token, {
          template: 'security_alert',
          eventKey: 'mfa_disabled',
        });
      }

      setUnenrollTargetId(null);
      setUnenrollCode('');
      setStatusMessage('Authenticator factor removed.');
      await onRefreshSecurityState?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to remove two-factor authenticator.'
      );
    } finally {
      setMfaBusy(false);
    }
  };

  const handleExportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    const parsed = passphraseSchema.safeParse(exportPassphrase);
    if (!parsed.success) {
      setErrorMessage('Backup passphrase must be at least 10 characters.');
      return;
    }
    try {
      const encrypted = await exportEncryptedBackup(items, collections, exportPassphrase);
      const blob = new Blob([JSON.stringify(encrypted, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lok-vault-backup-${new Date().toISOString().slice(0, 10)}.lok-backup.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportPassphrase('');
      setShowExportForm(false);
      await logNonSensitiveSecurityEvent(userId, 'backup_exported', {
        eventSummary: 'Encrypted backup exported locally.',
      }).catch(() => {});
      setStatusMessage('Encrypted backup exported.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to export backup.');
    }
  };

  const handleImportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    if (!importFileText) {
      setErrorMessage('Select an encrypted LOK backup file first.');
      return;
    }
    try {
      const parsedJson = JSON.parse(importFileText) as EncryptedBackupFile;
      const decrypted = await importEncryptedBackup(parsedJson, importPassphrase);
      await onImportItems(decrypted.items, decrypted.collections);
      await logNonSensitiveSecurityEvent(userId, 'backup_imported', {
        eventSummary: `Merged ${decrypted.items.length} encrypted credentials from backup.`,
      }).catch(() => {});
      setImportPassphrase('');
      setImportFileText(null);
      setStatusMessage(`Imported ${decrypted.items.length} encrypted credentials.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to decrypt backup with that passphrase.'
      );
    }
  };

  const handleDeleteVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText !== 'DELETE MY VAULT') return;
    setDeletingVault(true);
    setErrorMessage(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        setErrorMessage('Active authentication session required.');
        setDeletingVault(false);
        return;
      }
      const authorizationToken = await fresh.authorize(token, 'vault_reset');
      if (!authorizationToken) { setDeletingVault(false); return; }
      await resetVaultApi(token, 'DELETE MY VAULT', authorizationToken);
      onVaultDeleted();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete vault.');
      setDeletingVault(false);
    }
  };

  const handleRequestAccountDeleteOtp = async () => {
    setErrorMessage(null);
    const token = await getAccessToken();
    if (!token) {
      setErrorMessage('Active authentication session required.');
      return;
    }
    setAcctDeleteBusy(true);
    try {
      const res = await requestOtpChallengeApi(token, 'account_delete');
      setAcctDeleteChallengeId(res.challengeId);
      setStatusMessage(
        `Sent a 6-digit account deletion verification code to ${userDisplay.email || 'your account email'}.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setAcctDeleteBusy(false);
    }
  };

  const handleVerifyAccountDeleteOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const token = await getAccessToken();
    if (!token || !acctDeleteChallengeId) return;

    setAcctDeleteBusy(true);
    try {
      const verified = await verifyOtpChallengeApi(token, {
        challengeId: acctDeleteChallengeId,
        purpose: 'account_delete',
        code: acctDeleteOtp.replace(/\D/g, ''),
      });
      setAcctDeleteAuthToken(verified.authorizationToken);
      setAcctDeleteOtp('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setAcctDeleteBusy(false);
    }
  };

  const handlePermanentAccountDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (acctDeletePhrase !== 'DELETE MY ACCOUNT' || !acctDeleteAuthToken) return;
    const token = await getAccessToken();
    if (!token) return;

    setAcctDeleteBusy(true);
    try {
      await deleteAccountPermanentlyApi(token, {
        authorizationToken: acctDeleteAuthToken,
        confirmationPhrase: 'DELETE MY ACCOUNT',
      });
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      onAccountDeleted?.();
      if (!onAccountDeleted) {
        onSignOut();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to permanently delete account.'
      );
      setAcctDeleteBusy(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    if (!currentSessionKeyHash) return;
    setRevokingSessions(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const revokedCount = await revokeOtherUserSessionsRpc(currentSessionKeyHash);
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Sign-out service unavailable.');
      const { error: authSignOutError } = await supabase.auth.signOut({ scope: 'others' });
      if (authSignOutError) throw new Error('Vault sessions were revoked, but provider sign-out could not be confirmed. Please retry.');

      if (revokedCount > 0) {
        const token = await getAccessToken();
        if (token) {
          void dispatchClientSecurityEmail(token, {
            template: 'security_alert',
            eventKey: 'sessions_revoked',
          });
        }
        setStatusMessage(
          `Revoked ${revokedCount} other active ${revokedCount === 1 ? 'session' : 'sessions'}.`
        );
      } else {
        setStatusMessage('No other active sessions found.');
      }

      await onRefreshSecurityState?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to revoke other sessions.'
      );
    } finally {
      setRevokingSessions(false);
    }
  };

  const handleSignOutEverywhere = async () => {
    setRevokingSessions(true);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Sign-out service unavailable.');
      const { error } = await supabase.auth.signOut({ scope: 'global' });
      if (error) throw new Error('Unable to confirm sign-out on every device. Please retry.');
      onSignOut();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign out all devices.');
    } finally {
      setRevokingSessions(false);
    }
  };

  const underlineInput =
    'w-full bg-transparent border-b border-[#090909]/20 dark:border-white/20 pb-2 pt-1 font-mono text-xs text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/60 focus:border-[#333333] dark:focus:border-[#DDDDDD] focus:outline-none';
  const selectOptionClass = 'bg-white dark:bg-[#121212] text-[#090909] dark:text-[#FFFFFF]';

  const DeviceIcon = ({ type }: { type: string }) => {
    if (type === 'Mobile') return <Smartphone className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" />;
    if (type === 'Tablet') return <Tablet className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" />;
    return <Laptop className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" />;
  };

  return (
    <div className="lok-tool h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121212] px-6 py-8 sm:px-12">
      {fresh.dialog}
      <div className="mx-auto max-w-2xl space-y-7">
        {/* Heading + Horizontal Tabs */}
        <div className="space-y-4">
          <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#090909] dark:text-[#FFFFFF]">
            Settings
          </h1>

          <div className="flex flex-wrap items-center gap-6 border-b border-[#090909]/12 dark:border-white/14">
            {(
              [
                { id: 'profile', label: 'Profile' },
                { id: 'appearance', label: 'Appearance' },
                { id: 'security', label: 'Security' },
                { id: 'sessions', label: 'Sessions & activity' },
                { id: 'backups', label: 'Backups & import' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    onTabChange?.(tab.id);
                    setErrorMessage(null);
                  }}
                  className={`pb-2.5 text-xs -mb-px transition-colors cursor-pointer ${
                    active
                      ? 'border-b-2 border-[#090909] dark:border-[#DDDDDD] font-medium text-[#090909] dark:text-[#FFFFFF]'
                      : 'text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 border-l-2 border-[#333333] dark:border-[#DDDDDD] pl-3 py-1 text-xs text-[#090909] dark:text-[#FFFFFF]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD] shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="border-l-2 border-[#B94A48] dark:border-[#F87171] pl-3 py-1 text-xs text-[#B94A48] dark:text-[#F87171]">
            {errorMessage}
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="divide-y divide-[#090909]/10 dark:divide-white/12">
            {(
              [
                {
                  title: 'Auto-lock',
                  subtitle: `After ${preferences.autoLockMinutes} minutes of inactivity`,
                  ariaLabel: 'Auto-lock inactivity minutes',
                  value: preferences.autoLockMinutes,
                  options: [1, 5, 10, 15, 30, 60].map((m) => ({
                    value: m,
                    label: `${m} ${m === 1 ? 'minute' : 'minutes'}`,
                  })),
                  onSelect: (v: number) => ({ ...preferences, autoLockMinutes: v }),
                },
                {
                  title: 'Password reveal',
                  subtitle: 'Hide sensitive fields automatically',
                  ariaLabel: 'Password reveal timeout',
                  value: preferences.revealDurationSeconds,
                  options: [10, 20, 30, 60].map((s) => ({ value: s, label: `${s} seconds` })),
                  onSelect: (v: number) => ({ ...preferences, revealDurationSeconds: v }),
                },
                {
                  title: 'Clipboard clear',
                  subtitle: 'Best-effort clear only if unchanged, focused and clipboard-read is already allowed',
                  ariaLabel: 'Clipboard clear timeout',
                  value: preferences.clipboardClearSeconds,
                  options: [10, 20, 30, 60].map((s) => ({ value: s, label: `${s} seconds` })),
                  onSelect: (v: number) => ({ ...preferences, clipboardClearSeconds: v }),
                },
              ] as const
            ).map((row) => (
              <div key={row.ariaLabel} className="flex items-center justify-between gap-4 py-5">
                <div>
                  <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">{row.title}</div>
                  <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">{row.subtitle}</div>
                </div>
                <select
                  aria-label={row.ariaLabel}
                  value={row.value}
                  onChange={(e) => handleSavePrefs(row.onSelect(Number(e.target.value)))}
                  className="bg-transparent text-xs font-medium text-[#333333] dark:text-[#DDDDDD] focus:outline-none cursor-pointer"
                >
                  {row.options.map((opt) => (
                    <option key={opt.value} value={opt.value} className={selectOptionClass}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {/* Password History Retention */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                  Saved password history
                </div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Keep replaced passwords protected inside each entry
                </div>
              </div>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#090909] dark:text-[#FFFFFF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.passwordHistoryEnabled}
                    onChange={(e) =>
                      handleSavePrefs({
                        ...preferences,
                        passwordHistoryEnabled: e.target.checked,
                      })
                    }
                    className="accent-[#333333] dark:accent-[#FFFFFF]"
                  />
                  <span>Enabled</span>
                </label>
                {preferences.passwordHistoryEnabled && (
                  <select
                    aria-label="Password history limit"
                    value={preferences.passwordHistoryLimit}
                    onChange={(e) =>
                      handleSavePrefs({
                        ...preferences,
                        passwordHistoryLimit: Number(e.target.value),
                      })
                    }
                    className="bg-transparent text-xs font-medium text-[#333333] dark:text-[#DDDDDD] focus:outline-none cursor-pointer"
                  >
                    {[1, 3, 5, 10, 25].map((n) => (
                      <option key={n} value={n} className={selectOptionClass}>
                        Keep {n}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Security Email Preferences */}
            <div className="py-5 space-y-3">
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Security email alerts</div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Security verification codes are always sent regardless of optional alert settings
                </div>
              </div>
              <div className="flex flex-wrap gap-6 text-xs text-[#090909] dark:text-[#FFFFFF]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.emailSecurityAlerts}
                    onChange={(e) =>
                      handleSavePrefs({
                        ...preferences,
                        emailSecurityAlerts: e.target.checked,
                      })
                    }
                    className="accent-[#333333] dark:accent-[#FFFFFF]"
                  />
                  <span>Notify on passphrase, MFA, or recovery changes</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.emailNewDeviceAlerts}
                    onChange={(e) =>
                      handleSavePrefs({
                        ...preferences,
                        emailNewDeviceAlerts: e.target.checked,
                      })
                    }
                    className="accent-[#333333] dark:accent-[#FFFFFF]"
                  />
                  <span>Notify on new device sign-in</span>
                </label>
              </div>
            </div>

            {/* Passphrase Rotation */}
            <div className="py-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Vault passphrase</div>
                  <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    Change your encryption passphrase without re-encrypting stored items
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRotateForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                >
                  <span>{showRotateForm ? 'Close' : 'Change'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {showRotateForm && (
                <form
                  onSubmit={handleRotatePassphrase}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2"
                >
                  <input
                    type="password"
                    required
                    placeholder="Current passphrase"
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    className={underlineInput}
                  />
                  <input
                    type="password"
                    required
                    placeholder="New passphrase (min 10)"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className={underlineInput}
                  />
                  <input
                    type="password"
                    required
                    placeholder="Confirm new passphrase"
                    value={confirmNewPass}
                    onChange={(e) => setConfirmNewPass(e.target.value)}
                    className={underlineInput}
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={rotating}
                      className="rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer"
                    >
                      {rotating ? 'Updating passphrase...' : 'Update passphrase'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Personal Recovery Kit */}
            <div className="py-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                    <KeyRound className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                    <span>Vault recovery</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    {hasRecoveryKey ? (
                      <>
                        {hasDeviceRecovery(config) ? 'Device recovery enabled on this browser · ' : 'Device recovery not set up · '} Recovery key ID{' '}
                        <span className="font-mono text-[#090909] dark:text-[#FFFFFF]">
                          {config.recoveryKeyFingerprint}
                        </span>
                      </>
                    ) : (
                      'Not set up yet. Create a Personal Recovery Key so you can recover access if needed.'
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() =>
                      setRecoveryPanelMode((m) =>
                        m === 'create_or_rotate' ? 'none' : 'create_or_rotate'
                      )
                    }
                    className="text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                  >
                    {hasRecoveryKey ? 'Set up / replace recovery' : 'Set up recovery'}
                  </button>
                  {hasRecoveryKey && (
                    <button
                      type="button"
                      onClick={() =>
                        setRecoveryPanelMode((m) => (m === 'revoke' ? 'none' : 'revoke'))
                      }
                      className="text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">{hasDeviceRecovery(config)
                ? 'On this browser, verify email and then use your enrolled device PIN, fingerprint or face verification to reset a forgotten vault passphrase. No code to memorize. Keep an offline backup in case you lose access to this browser.'
                : 'Set up recovery with a compatible device while you still know your passphrase. Device recovery is browser-specific; keep a saved offline backup rather than memorizing a key.'}</p>
              {hasDeviceRecovery(config) && <button type="button" className="text-xs underline" onClick={() => {
                try { removeDeviceRecovery(config); setStatusMessage('Device recovery removed from this browser.'); }
                catch { setErrorMessage('Could not remove device recovery.'); }
              }}>Remove recovery from this browser</button>}

              {recoveryPanelMode === 'create_or_rotate' && (
                <form
                  onSubmit={handleCreateOrRotateRecoveryKey}
                  className="rounded-lg bg-[#FFFFFF] dark:bg-[#050505] border border-[#090909]/10 dark:border-white/12 p-4 space-y-3"
                >
                  <p className="text-xs text-[#535353] dark:text-[#BBBBBB] leading-relaxed">
                    {hasRecoveryKey
                      ? 'This replaces your old recovery key (including previously enrolled devices and printed copies). You can then set up device recovery, or save a new backup. Enter your current vault passphrase.'
                      : 'Enter your current vault passphrase to create a fresh Personal Recovery Key on this device.'}
                  </p>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[200px]">
                      <input
                        type="password"
                        required
                        placeholder="Confirm current vault passphrase"
                        value={recoveryPassphrase}
                        onChange={(e) => setRecoveryPassphrase(e.target.value)}
                        className={underlineInput}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={recoveryBusy}
                      className="rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] disabled:opacity-50 cursor-pointer"
                    >
                      {recoveryBusy
                        ? 'Creating recovery kit...'
                        : hasRecoveryKey
                          ? 'Regenerate Recovery Kit'
                          : 'Generate Recovery Kit'}
                    </button>
                  </div>
                </form>
              )}

              {recoveryPanelMode === 'revoke' && (
                <form
                  onSubmit={handleRevokeRecoveryKey}
                  className="rounded-lg bg-[#EAEAEA]/55 dark:bg-[#202020] border border-[#909090]/25 dark:border-[#909090]/35 p-4 space-y-3"
                >
                  <p className="text-xs text-[#090909] dark:text-[#FFFFFF] leading-relaxed">
                    Revoking clears your saved recovery setup from the cloud. Without a Recovery
                    Key, forgetting your vault passphrase makes stored data unrecoverable.
                  </p>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[200px]">
                      <input
                        type="password"
                        required
                        placeholder="Confirm current vault passphrase"
                        value={recoveryPassphrase}
                        onChange={(e) => setRecoveryPassphrase(e.target.value)}
                        className={underlineInput}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={recoveryBusy}
                      className="rounded-lg bg-[#B94A48] px-4 py-2 text-xs font-medium text-white disabled:opacity-50 cursor-pointer"
                    >
                      {recoveryBusy ? 'Revoking...' : 'Confirm revoke'}
                    </button>
                  </div>
                </form>
              )}

              {freshRecoveryKit && (
                <div className="pt-2">
                  <RecoveryKitSheet
                    config={config}
                    accountName={userDisplay.name}
                    accountEmail={userDisplay.email}
                    recoveryKey={freshRecoveryKit.recoveryKey}
                    fingerprint={freshRecoveryKit.fingerprint}
                    generatedAtIso={freshRecoveryKit.generatedAtIso}
                    confirmButtonLabel="Done"
                    onConfirmDone={() => {
                      setFreshRecoveryKit(null);
                      setStatusMessage('Recovery settings updated.');
                    }}
                  />
                </div>
              )}
            </div>

            <AccountPasskeySettings key={userId} />

            {/* Two-Factor Authentication */}
            <div className="py-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                    <span>Two-factor authentication</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    {mfaFactors.length > 0
                      ? `${mfaFactors.length} authenticator ${mfaFactors.length === 1 ? 'app' : 'apps'} protecting vault access`
                      : 'Add an authenticator app for an extra layer of account protection'}
                  </div>
                </div>
                {!mfaEnrolling && (
                  <button
                    type="button"
                    disabled={mfaBusy}
                    onClick={handleStartMfaEnroll}
                    className="rounded-lg border border-[#090909]/15 dark:border-white/16 px-3 py-1.5 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
                  >
                    Add authenticator app
                  </button>
                )}
              </div>

              {!mfaEnrolling && mfaFactors.length === 0 && (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label htmlFor="mfa-device-label" className="text-[#535353] dark:text-[#BBBBBB]">
                    Device label:
                  </label>
                  <input
                    id="mfa-device-label"
                    type="text"
                    value={mfaFriendlyName}
                    onChange={(e) => setMfaFriendlyName(e.target.value)}
                    className="w-48 bg-transparent border-b border-[#090909]/20 dark:border-white/20 pb-1 text-xs text-[#090909] dark:text-[#FFFFFF] focus:border-[#333333] focus:outline-none"
                  />
                </div>
              )}

              {mfaEnrolling && (
                <form
                  onSubmit={handleVerifyMfaEnroll}
                  className="rounded-lg bg-[#FFFFFF] dark:bg-[#050505] p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row items-start gap-5">
                    <img
                      src={mfaEnrolling.qrDataUri}
                      alt="Scan TOTP QR code with authenticator app"
                      width={168}
                      height={168}
                      className="rounded-md bg-white dark:bg-[#121212] p-2 border border-[#090909]/12 dark:border-white/14 shrink-0"
                    />
                    <div className="space-y-3 min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#090909] dark:text-[#FFFFFF]">
                        Scan locally with Google Authenticator, 1Password, Authy, or Ente Auth
                      </p>
                      <p className="text-[11px] text-[#535353] dark:text-[#BBBBBB] leading-relaxed">
                        This QR code was generated inside your browser memory and never sent to any
                        external QR service.
                      </p>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-[#535353] dark:text-[#BBBBBB]">
                          Manual setup key
                        </div>
                        <div className="mt-1 font-mono text-xs break-all text-[#090909] dark:text-[#FFFFFF]">
                          {mfaEnrolling.secret}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-end gap-3 pt-1">
                        <div className="w-40">
                          <label htmlFor="mfa-verify-code" className="block text-[11px] text-[#333333] dark:text-[#DDDDDD]">
                            6-digit code
                          </label>
                          <input
                            id="mfa-verify-code"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={mfaVerifyCode}
                            onChange={(e) =>
                              setMfaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="000000"
                            className="mt-1 w-full bg-transparent border-b-2 border-[#333333] pb-1 font-mono text-base tracking-[0.2em] text-[#090909] dark:text-[#FFFFFF] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={mfaBusy}
                          className="rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-white dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] cursor-pointer"
                        >
                          {mfaBusy ? 'Verifying...' : 'Verify & enable'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelMfaEnroll}
                          className="text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {mfaFactors.length > 0 && (
                <div className="divide-y divide-[#090909]/8 dark:divide-white/10 border-t border-[#090909]/8 dark:border-white/10">
                  {mfaFactors.map((factor) => (
                    <div key={factor.id} className="py-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#090909] dark:text-[#FFFFFF]">
                            {factor.friendlyName || 'TOTP Authenticator'}
                          </div>
                          {factor.createdAt && (
                            <div className="text-[11px] font-mono text-[#535353] dark:text-[#BBBBBB]">
                              Added {new Date(factor.createdAt).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setUnenrollTargetId((prev) => (prev === factor.id ? null : factor.id));
                            setUnenrollCode('');
                          }}
                          className="text-xs text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
                        >
                          {unenrollTargetId === factor.id ? 'Cancel' : 'Remove'}
                        </button>
                      </div>

                      {unenrollTargetId === factor.id && (
                        <form
                          onSubmit={handleUnenrollMfa}
                          className="flex flex-wrap items-end gap-3 pt-1"
                        >
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            placeholder="6-digit authenticator code"
                            value={unenrollCode}
                            onChange={(e) =>
                              setUnenrollCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            className="w-48 bg-transparent border-b border-[#B94A48]/60 dark:border-[#F87171]/60 pb-1 font-mono text-xs text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/60 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={mfaBusy}
                            className="rounded-lg bg-[#B94A48] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            Confirm remove
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                  <p className="pt-2.5 text-[11px] leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    Tip: Enroll a second backup authenticator device above so a lost phone never
                    locks you out of your account.
                  </p>
                </div>
              )}
            </div>

            {/* Danger Zone: Delete Vault vs Permanent Account Deletion */}
            <div className="py-5 space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-[#B94A48] dark:text-[#F87171]">Reset encrypted vault</div>
                    <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                      Erase all encrypted credentials and collections while keeping your sign-in account
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm((v) => !v)}
                    className="text-xs font-medium text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    {showDeleteConfirm ? 'Cancel' : 'Reset vault ↗'}
                  </button>
                </div>

                {showDeleteConfirm && (
                  <form onSubmit={handleDeleteVault} className="flex flex-wrap items-end gap-4 pt-1">
                    <div className="flex-1 min-w-[200px]">
                      <input
                        type="text"
                        placeholder="Type DELETE MY VAULT"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        className={underlineInput}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={deleteConfirmText !== 'DELETE MY VAULT' || deletingVault}
                      className="rounded-lg bg-[#B94A48] px-4 py-2 text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
                    >
                      {deletingVault ? 'Deleting vault...' : 'Delete encrypted vault'}
                    </button>
                  </form>
                )}
              </div>

              <div className="border-t border-[#090909]/10 dark:border-white/12 pt-5 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#B94A48] dark:text-[#F87171]">
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete account permanently</span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                      Permanently deletes your LOK user account, vault records, preferences,
                      sessions, and authentication record after email verification.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAccountDelete((v) => !v)}
                    className="text-xs font-medium text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer shrink-0"
                  >
                    {showAccountDelete ? 'Cancel' : 'Delete account ↗'}
                  </button>
                </div>

                {showAccountDelete && (
                  <div className="rounded-lg bg-[#EAEAEA]/55 dark:bg-[#202020] border border-[#909090]/25 dark:border-[#909090]/35 p-4 space-y-4">
                    <div className="flex items-start gap-2 text-xs text-[#090909] dark:text-[#FFFFFF] leading-relaxed">
                      <AlertTriangle className="h-4 w-4 text-[#B94A48] dark:text-[#F87171] shrink-0 mt-0.5" />
                      <span>
                        Permanent deletion erases all cloud records immediately. Any encrypted
                        backup files or printed Recovery Kits you saved offline remain on your own
                        devices.
                      </span>
                    </div>

                    {!acctDeleteAuthToken ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs text-[#535353] dark:text-[#BBBBBB]">
                            Step 1: Verify your email with a 6-digit security code.
                          </span>
                          <button
                            type="button"
                            disabled={acctDeleteBusy}
                            onClick={handleRequestAccountDeleteOtp}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-white dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] cursor-pointer"
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{acctDeleteChallengeId ? 'Resend code' : 'Send 6-digit code'}</span>
                          </button>
                        </div>

                        {acctDeleteChallengeId && (
                          <form
                            onSubmit={handleVerifyAccountDeleteOtp}
                            className="flex flex-wrap items-end gap-3"
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              placeholder="Enter 6-digit email code"
                              value={acctDeleteOtp}
                              onChange={(e) =>
                                setAcctDeleteOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                              }
                              className="w-48 bg-transparent border-b border-[#B94A48]/60 dark:border-[#F87171]/60 pb-1 font-mono text-xs text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/60 focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={acctDeleteBusy || acctDeleteOtp.length !== 6}
                              className="rounded-lg bg-[#B94A48] px-4 py-2 text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
                            >
                              Verify code
                            </button>
                          </form>
                        )}
                      </div>
                    ) : (
                      <form onSubmit={handlePermanentAccountDelete} className="space-y-3">
                        <p className="text-xs font-medium text-[#090909] dark:text-[#FFFFFF]">
                          Step 2: Type <span className="font-mono">DELETE MY ACCOUNT</span> to
                          permanently erase your account.
                        </p>
                        <div className="flex flex-wrap items-end gap-3">
                          <div className="flex-1 min-w-[200px]">
                            <input
                              type="text"
                              required
                              placeholder="DELETE MY ACCOUNT"
                              value={acctDeletePhrase}
                              onChange={(e) => setAcctDeletePhrase(e.target.value)}
                              className={underlineInput}
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={acctDeletePhrase !== 'DELETE MY ACCOUNT' || acctDeleteBusy}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B94A48] px-4 py-2 text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
                          >
                            {acctDeleteBusy ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Deleting account...</span>
                              </>
                            ) : (
                              <>
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Erase account forever</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Sessions & Activity Tab */}
        {activeTab === 'sessions' && (
          <div className="space-y-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium text-[#090909] dark:text-[#FFFFFF] flex items-center gap-2">
                    <MonitorSmartphone className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                    <span>Signed-in devices &amp; browser sessions</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    Revoking sessions clears server refresh tokens and prompts immediate sign-out on
                    active browser tabs.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    disabled={revokingSessions}
                    onClick={handleRevokeOtherSessions}
                    className="rounded-lg border border-[#090909]/15 dark:border-white/16 px-3 py-1.5 font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
                  >
                    Sign out other sessions
                  </button>
                  <button
                    type="button"
                    disabled={revokingSessions}
                    onClick={handleSignOutEverywhere}
                    className="rounded-lg bg-[#B94A48] px-3 py-1.5 font-medium text-white cursor-pointer"
                  >
                    Sign out everywhere
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
                {sessions.length === 0 ? (
                  <div className="py-5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    No device sessions recorded yet.
                  </div>
                ) : (
                  sessions.map((sess) => {
                    const isCurrent =
                      Boolean(currentSessionKeyHash) &&
                      sess.sessionKeyHash === currentSessionKeyHash;
                    return (
                      <div
                        key={sess.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <DeviceIcon type={sess.deviceType} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                                {sess.browserName} · {sess.osName}
                              </span>
                              {isCurrent && (
                                <span className="rounded bg-[#EAEAEA] dark:bg-[#171717] px-1.5 py-0.5 text-[10px] font-medium text-[#333333] dark:text-[#DDDDDD]">
                                  Current session
                                </span>
                              )}
                              {sess.revokedAt && (
                                <span className="rounded bg-[#EAEAEA] dark:bg-[#202020] px-1.5 py-0.5 text-[10px] font-medium text-[#B94A48] dark:text-[#F87171]">
                                  Revoked
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] font-mono text-[#535353] dark:text-[#BBBBBB]">
                              Last active {new Date(sess.lastActiveAt).toLocaleString()} · Signed in{' '}
                              {new Date(sess.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-medium text-[#090909] dark:text-[#FFFFFF]">Recent security events</h2>
              <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
                {securityEvents.length === 0 ? (
                  <div className="py-5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    No security events logged yet.
                  </div>
                ) : (
                  securityEvents.slice(0, 20).map((evt) => (
                    <div
                      key={evt.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#090909] dark:text-[#FFFFFF]">
                          {evt.eventSummary || evt.eventType.replaceAll('_', ' ')}
                        </div>
                        {evt.deviceSummary && (
                          <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">{evt.deviceSummary}</div>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] shrink-0">
                        {new Date(evt.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="divide-y divide-[#090909]/10 dark:divide-white/12">
            <div className="flex items-center justify-between py-5">
              <div className="text-xs text-[#535353] dark:text-[#BBBBBB]">Account holder</div>
              <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">{userDisplay.name}</div>
            </div>
            {userDisplay.email && (
              <div className="flex items-center justify-between py-5">
                <div className="text-xs text-[#535353] dark:text-[#BBBBBB]">Email</div>
                <div className="font-mono text-xs text-[#090909] dark:text-[#FFFFFF]">{userDisplay.email}</div>
              </div>
            )}
            <div className="flex items-center justify-between py-5">
              <div className="text-xs text-[#535353] dark:text-[#BBBBBB]">Authentication provider</div>
              <div className="text-xs font-medium uppercase tracking-wider text-[#333333] dark:text-[#DDDDDD]">
                {userDisplay.providerLabel}
              </div>
            </div>
            <InstallAppButton className="block w-full text-left py-5 text-sm font-medium underline underline-offset-4" />
            <div className="flex items-center justify-between py-5">
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Account session</div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Clears decrypted memory key and signs out
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
              >
                <span>Sign out</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Appearance Tab */}
        {activeTab === 'appearance' && (
          <div className="divide-y divide-[#090909]/10 dark:divide-white/12">
            <div className="flex items-center justify-between gap-6 py-5">
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                  Black &amp; Light theme
                </div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  {resolvedTheme === 'dark'
                    ? 'Black theme active — toggle off for editorial light'
                    : 'Editorial light active — toggle on for black theme'}
                </div>
              </div>
              <ThemeToggle monochrome
                checked={resolvedTheme === 'dark'}
                ariaLabel="Toggle black and light theme"
                onChange={(on) => handleSavePrefs({ ...preferences, theme: on ? 'dark' : 'light' })}
              />
            </div>
            <button
              type="button"
              onClick={() => handleSavePrefs({ ...preferences, theme: 'system' })}
              className="flex w-full items-center justify-between py-5 text-left cursor-pointer"
            >
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                  Match system
                </div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Follow your operating system appearance preference
                </div>
              </div>
              <span
                className={`text-xs font-medium ${
                  themePref === 'system'
                    ? 'text-[#333333] dark:text-[#DDDDDD]'
                    : 'text-[#535353] dark:text-[#BBBBBB]'
                }`}
              >
                {themePref === 'system' ? 'Active' : 'Select'}
              </span>
            </button>

            {/* Compact Keyboard Shortcuts section */}
            <div className="py-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                    Keyboard shortcuts
                  </div>
                  <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    Works across Windows, macOS, and Linux while preserving browser reload controls
                  </div>
                </div>
                {onOpenShortcuts && (
                  <button
                    type="button"
                    onClick={onOpenShortcuts}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                  >
                    <span>View full guide</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#090909]/8 dark:divide-white/10 border-t border-b border-[#090909]/8 dark:border-white/10">
                {(
                  [
                    { id: 'open_search', label: 'Universal search' },
                    { id: 'new_credential', label: 'New credential' },
                    { id: 'save_form', label: 'Save active credential form' },
                    { id: 'lock_vault', label: 'Lock vault immediately' },
                    { id: 'open_generator', label: 'Password generator' },
                    { id: 'open_favorites', label: 'Favorites' },
                    { id: 'open_security_center', label: 'Security Center' },
                    { id: 'sync_vault_alt', label: 'Sync vault data (in-app)' },
                    { id: 'toggle_theme', label: 'Switch light / dark theme' },
                    { id: 'open_help', label: 'Open shortcuts reference' },
                  ] satisfies Array<{ id: ShortcutActionId; label: string }>
                ).map((entry) => {
                  const keys = formatShortcutKeys(entry.id, shortcutPlatform);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-4 py-2 text-xs"
                    >
                      <span className="text-[#090909] dark:text-[#FFFFFF]">{entry.label}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {keys.map((part, idx) => (
                          <React.Fragment key={`${entry.id}-${part}-${idx}`}>
                            {idx > 0 && (
                              <span className="text-[10px] text-[#535353] dark:text-[#BBBBBB]">
                                +
                              </span>
                            )}
                            <kbd className="rounded border border-[#090909]/14 dark:border-white/16 bg-[#FFFFFF] dark:bg-[#050505] px-1.5 py-0.5 font-mono text-[11px] text-[#090909] dark:text-[#FFFFFF]">
                              {part}
                            </kbd>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Backups & Import Tab */}
        {activeTab === 'backups' && (
          <div className="divide-y divide-[#090909]/10 dark:divide-white/12">
            {onOpenPasswordImport && (
              <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                    Import from browser or password manager
                  </div>
                  <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    Import CSV or JSON exports from Google Chrome, Edge, Firefox, Bitwarden, or
                    1Password locally with duplicate detection.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenPasswordImport}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open password importer</span>
                </button>
              </div>
            )}

            <form onSubmit={handleExportBackup} className="py-5 space-y-4">
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Export encrypted backup</div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Downloads an encrypted backup file containing all {items.length} entries.
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="password"
                    required
                    minLength={10}
                    placeholder="Backup passphrase (min 10 chars)"
                    value={exportPassphrase}
                    onChange={(e) => setExportPassphrase(e.target.value)}
                    className={underlineInput}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export archive</span>
                </button>
              </div>
            </form>

            {showExportForm && null}

            <form onSubmit={handleImportBackup} className="py-5 space-y-4">
              <div>
                <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">Import encrypted backup</div>
                <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  Decrypt a backup file on your device and merge it into your vault.
                </div>
              </div>
              <input
                type="file"
                accept=".json,.lok-backup.json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then(setImportFileText);
                }}
                className="block w-full text-xs text-[#535353] dark:text-[#BBBBBB]"
              />
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="password"
                    required
                    placeholder="Backup passphrase"
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    className={underlineInput}
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg border border-[#090909]/15 dark:border-white/16 px-4 py-2 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
                >
                  Import &amp; merge
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
