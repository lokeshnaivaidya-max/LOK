import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  KeyRound,
  LogOut,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CustomCollection,
  EncryptedBackupFile,
  UserPreferences,
  VaultConfigRecord,
  VaultItem,
} from '../../types/vault';
import {
  exportEncryptedBackup,
  importEncryptedBackup,
  rotateVaultPassphrase,
} from '../../lib/crypto/vaultCrypto';
import { passphraseSchema } from '../../lib/security/validation';
import {
  deleteEntireUserVault,
  logNonSensitiveSecurityEvent,
  saveUserPreferences,
  saveVaultConfig,
} from '../../lib/supabase/vaultSync';
import { LokWordmark } from '../branding/LokLogo';
import { ThemeSwitcher, useTheme } from '../../hooks/useTheme';

interface SettingsPageProps {
  userId: string;
  userDisplay: {
    name: string;
    email?: string;
    providerLabel: string;
  };
  config: VaultConfigRecord;
  items: VaultItem[];
  collections: CustomCollection[];
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
  onRotateConfig: (nextConfig: VaultConfigRecord, nextVek: CryptoKey) => void;
  onImportItems: (
    importedItems: VaultItem[],
    importedCollections: CustomCollection[]
  ) => Promise<void>;
  onVaultDeleted: () => void;
  onSignOut: () => void;
  onBackToVault: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  userId,
  userDisplay,
  config,
  items,
  collections,
  preferences,
  onUpdatePreferences,
  onRotateConfig,
  onImportItems,
  onVaultDeleted,
  onSignOut,
  onBackToVault,
}) => {
  const { setPreference: setThemePref } = useTheme();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Passphrase rotation
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [rotating, setRotating] = useState(false);

  // Backup export/import
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importFileText, setImportFileText] = useState<string | null>(null);

  // Vault deletion
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleSaveTimers = async (next: UserPreferences) => {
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
      const { config: nextConfig, vek } = await rotateVaultPassphrase(
        currentPass,
        newPass,
        config
      );
      const saved = await saveVaultConfig(nextConfig);
      await logNonSensitiveSecurityEvent(userId, 'passphrase_rotated').catch(() => {});
      onRotateConfig(saved, vek);
      setCurrentPass('');
      setNewPass('');
      setConfirmNewPass('');
      setStatusMessage('Vault passphrase rotated and re-wrapped successfully.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to verify current passphrase.'
      );
    } finally {
      setRotating(false);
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
      await logNonSensitiveSecurityEvent(userId, 'backup_exported').catch(() => {});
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
      setErrorMessage('Select a .lok-backup.json file first.');
      return;
    }
    try {
      const parsedJson = JSON.parse(importFileText) as EncryptedBackupFile;
      const decrypted = await importEncryptedBackup(parsedJson, importPassphrase);
      await onImportItems(decrypted.items, decrypted.collections);
      await logNonSensitiveSecurityEvent(userId, 'backup_imported').catch(() => {});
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
    setDeleting(true);
    try {
      await deleteEntireUserVault(userId);
      onVaultDeleted();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete vault.');
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#F5F3E9]/70 dark:bg-[#101110] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]';

  return (
    <div className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0]">
      <header className="border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToVault}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Vault</span>
            </button>
            <LokWordmark size="sm" />
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
        <div>
          <h1 className="font-serif text-4xl">Vault Settings</h1>
          <p className="mt-1 text-sm text-[#777B72] dark:text-[#A4AAA1]">
            Manage security timers, passphrase rotation, encrypted backups, and account session.
          </p>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-[#6A8E68]/40 bg-[#B8C9B7]/25 px-4 py-3 text-xs font-medium">
            <CheckCircle2 className="h-4 w-4 text-[#4F704D] dark:text-[#B8C9B7]" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border border-[#B94A48]/40 bg-[#B94A48]/10 px-4 py-3 text-xs text-[#B94A48]">
            {errorMessage}
          </div>
        )}

        {/* Profile & Theme */}
        <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-medium">Account & Theme</h2>
              <p className="mt-1 text-xs text-[#777B72] dark:text-[#A4AAA1]">
                {userDisplay.name} · {userDisplay.email} · Connected via {userDisplay.providerLabel}
              </p>
            </div>
            <ThemeSwitcher />
          </div>
        </section>

        {/* Timers & Clipboard */}
        <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-4">
          <h2 className="text-sm font-medium">Auto-Lock & Secret Masking</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-autolock" className="block text-xs text-[#777B72] dark:text-[#A4AAA1] mb-1">
                Auto-lock inactivity (minutes)
              </label>
              <select
                id="pref-autolock"
                value={preferences.autoLockMinutes}
                onChange={(e) =>
                  handleSaveTimers({
                    ...preferences,
                    autoLockMinutes: Number(e.target.value),
                  })
                }
                className={inputClass}
              >
                {[1, 5, 10, 15, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pref-reveal" className="block text-xs text-[#777B72] dark:text-[#A4AAA1] mb-1">
                Mask revealed passwords after
              </label>
              <select
                id="pref-reveal"
                value={preferences.revealDurationSeconds}
                onChange={(e) =>
                  handleSaveTimers({
                    ...preferences,
                    revealDurationSeconds: Number(e.target.value),
                  })
                }
                className={inputClass}
              >
                {[10, 20, 30, 60].map((s) => (
                  <option key={s} value={s}>
                    {s} seconds
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pref-clip" className="block text-xs text-[#777B72] dark:text-[#A4AAA1] mb-1">
                Attempt clipboard clear after
              </label>
              <select
                id="pref-clip"
                value={preferences.clipboardClearSeconds}
                onChange={(e) =>
                  handleSaveTimers({
                    ...preferences,
                    clipboardClearSeconds: Number(e.target.value),
                  })
                }
                className={inputClass}
              >
                {[10, 20, 30, 60].map((s) => (
                  <option key={s} value={s}>
                    {s} seconds
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
            Clipboard clearing limitation: Browsers only allow web pages to overwrite the clipboard
            while the tab remains focused; OS-level clipboard history managers cannot be cleared by
            any web application.
          </p>
        </section>

        {/* Passphrase Change */}
        <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <h2>Change Vault Passphrase</h2>
          </div>
          <form onSubmit={handleRotatePassphrase} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              required
              placeholder="Current passphrase"
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              className={`${inputClass} font-mono`}
            />
            <input
              type="password"
              required
              placeholder="New passphrase (min 10 chars)"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className={`${inputClass} font-mono`}
            />
            <input
              type="password"
              required
              placeholder="Confirm new passphrase"
              value={confirmNewPass}
              onChange={(e) => setConfirmNewPass(e.target.value)}
              className={`${inputClass} font-mono`}
            />
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={rotating}
                className="rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-4 py-2 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
              >
                {rotating ? 'Re-wrapping Vault Key...' : 'Rotate Passphrase'}
              </button>
            </div>
          </form>
        </section>

        {/* Encrypted Backup Export & Import */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Download className="h-4 w-4" aria-hidden="true" />
              <h2>Export Encrypted Backup</h2>
            </div>
            <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
              Creates an AES-256-GCM encrypted `.lok-backup.json` file protected by a backup
              passphrase.
            </p>
            <form onSubmit={handleExportBackup} className="space-y-3">
              <input
                type="password"
                required
                minLength={10}
                placeholder="Backup passphrase (min 10 chars)"
                value={exportPassphrase}
                onChange={(e) => setExportPassphrase(e.target.value)}
                className={`${inputClass} font-mono`}
              />
              <button
                type="submit"
                className="w-full rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 px-4 py-2 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
              >
                Download Encrypted Backup ({items.length} items)
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <h2>Import Encrypted Backup</h2>
            </div>
            <form onSubmit={handleImportBackup} className="space-y-3">
              <input
                type="file"
                accept=".json,.lok-backup.json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then(setImportFileText);
                }}
                className="block w-full text-xs text-[#777B72] dark:text-[#A4AAA1]"
              />
              <input
                type="password"
                required
                placeholder="Backup passphrase"
                value={importPassphrase}
                onChange={(e) => setImportPassphrase(e.target.value)}
                className={`${inputClass} font-mono`}
              />
              <button
                type="submit"
                className="w-full rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 px-4 py-2 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
              >
                Decrypt & Merge Into Vault
              </button>
            </form>
          </section>
        </div>

        {/* Danger Zone */}
        <section className="rounded-2xl border border-[#B94A48]/35 bg-[#B94A48]/6 p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[#B94A48]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <h2>Delete Encrypted Vault</h2>
          </div>
          <p className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
            Permanently deletes your encrypted vault items, collections, and key-wrapping
            configuration from Supabase. Type <span className="font-mono">DELETE MY VAULT</span>{' '}
            to confirm.
          </p>
          <form onSubmit={handleDeleteVault} className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="DELETE MY VAULT"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="flex-1 min-w-[200px] rounded-xl border border-[#B94A48]/35 bg-[#FDFCF8] dark:bg-[#101110] px-3 py-2 font-mono text-xs"
            />
            <button
              type="submit"
              disabled={deleteConfirmText !== 'DELETE MY VAULT' || deleting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B94A48] px-4 py-2 text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{deleting ? 'Deleting...' : 'Permanently Delete Vault'}</span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};
