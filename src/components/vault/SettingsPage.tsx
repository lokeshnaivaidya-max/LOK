import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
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
import { useTheme } from '../../hooks/useTheme';

type SettingsTab = 'profile' | 'appearance' | 'security' | 'backups';

export interface SettingsViewProps {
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
}

export const SettingsView: React.FC<SettingsViewProps> = ({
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
}) => {
  const { preference: themePref, setPreference: setThemePref } = useTheme();
  const [activeTab, setActiveTab] = useState<SettingsTab>('security');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Passphrase rotation expandable row
  const [showRotateForm, setShowRotateForm] = useState(false);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [rotating, setRotating] = useState(false);

  // Backup export/import
  const [showExportForm, setShowExportForm] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importFileText, setImportFileText] = useState<string | null>(null);

  // Vault deletion
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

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
      setShowRotateForm(false);
      setStatusMessage('Vault passphrase rotated successfully.');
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
      setShowExportForm(false);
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

  const underlineInput =
    'w-full bg-transparent border-b border-[#171D30]/20 pb-2 pt-1 font-mono text-xs text-[#171D30] focus:border-[#304DA8] focus:outline-none';

  return (
    <div className="h-full overflow-y-auto bg-[#FFFFFF] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-7">
        {/* Heading + Horizontal Tabs (Slide 13) */}
        <div className="space-y-4">
          <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#171D30]">
            Settings
          </h1>

          <div className="flex flex-wrap items-center gap-7 border-b border-[#171D30]/12">
            {(
              [
                { id: 'profile', label: 'Profile' },
                { id: 'appearance', label: 'Appearance' },
                { id: 'security', label: 'Security' },
                { id: 'backups', label: 'Backups' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setErrorMessage(null);
                  }}
                  className={`pb-2.5 text-xs -mb-px transition-colors cursor-pointer ${
                    active
                      ? 'border-b-2 border-[#18213B] font-medium text-[#171D30]'
                      : 'text-[#5E657A] hover:text-[#171D30]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 border-l-2 border-[#304DA8] pl-3 py-1 text-xs text-[#171D30]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#304DA8]" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="border-l-2 border-[#B94A48] pl-3 py-1 text-xs text-[#B94A48]">
            {errorMessage}
          </div>
        )}

        {/* Security Tab (Matches Slide 13 exact rows) */}
        {activeTab === 'security' && (
          <div className="divide-y divide-[#171D30]/10">
            <div className="flex items-center justify-between gap-4 py-5">
              <div>
                <div className="text-sm font-medium text-[#171D30]">Auto-lock</div>
                <div className="mt-0.5 text-xs text-[#5E657A]">
                  After {preferences.autoLockMinutes} minutes of inactivity
                </div>
              </div>
              <select
                aria-label="Auto-lock inactivity minutes"
                value={preferences.autoLockMinutes}
                onChange={(e) =>
                  handleSavePrefs({
                    ...preferences,
                    autoLockMinutes: Number(e.target.value),
                  })
                }
                className="bg-transparent text-xs font-medium text-[#304DA8] focus:outline-none cursor-pointer"
              >
                {[1, 5, 10, 15, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} {m === 1 ? 'minute' : 'minutes'}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 py-5">
              <div>
                <div className="text-sm font-medium text-[#171D30]">Password reveal</div>
                <div className="mt-0.5 text-xs text-[#5E657A]">
                  Hide sensitive fields automatically
                </div>
              </div>
              <select
                aria-label="Password reveal timeout"
                value={preferences.revealDurationSeconds}
                onChange={(e) =>
                  handleSavePrefs({
                    ...preferences,
                    revealDurationSeconds: Number(e.target.value),
                  })
                }
                className="bg-transparent text-xs font-medium text-[#304DA8] focus:outline-none cursor-pointer"
              >
                {[10, 20, 30, 60].map((s) => (
                  <option key={s} value={s}>
                    {s} seconds
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 py-5">
              <div>
                <div className="text-sm font-medium text-[#171D30]">Clipboard clear</div>
                <div className="mt-0.5 text-xs text-[#5E657A]">
                  Attempt browser clipboard clear when focused
                </div>
              </div>
              <select
                aria-label="Clipboard clear timeout"
                value={preferences.clipboardClearSeconds}
                onChange={(e) =>
                  handleSavePrefs({
                    ...preferences,
                    clipboardClearSeconds: Number(e.target.value),
                  })
                }
                className="bg-transparent text-xs font-medium text-[#304DA8] focus:outline-none cursor-pointer"
              >
                {[10, 20, 30, 60].map((s) => (
                  <option key={s} value={s}>
                    {s} seconds
                  </option>
                ))}
              </select>
            </div>

            <div className="py-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#171D30]">Vault passphrase</div>
                  <div className="mt-0.5 text-xs text-[#5E657A]">
                    Change your encryption passphrase
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRotateForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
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
                      className="rounded-lg bg-[#18213B] px-4 py-2 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors cursor-pointer"
                    >
                      {rotating ? 'Re-wrapping vault key...' : 'Rotate passphrase'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="py-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#171D30]">Encrypted backup</div>
                  <div className="mt-0.5 text-xs text-[#5E657A]">
                    Export an encrypted copy of your vault ({items.length} items)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExportForm((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
                >
                  <span>Export</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {showExportForm && (
                <form
                  onSubmit={handleExportBackup}
                  className="flex flex-wrap items-end gap-4 pt-1"
                >
                  <div className="flex-1 min-w-[200px]">
                    <input
                      type="password"
                      required
                      minLength={10}
                      placeholder="Backup passphrase (min 10 characters)"
                      value={exportPassphrase}
                      onChange={(e) => setExportPassphrase(e.target.value)}
                      className={underlineInput}
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#18213B] px-4 py-2 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] cursor-pointer"
                  >
                    Download .lok-backup.json
                  </button>
                </form>
              )}
            </div>

            {/* Danger Zone */}
            <div className="py-5 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#B94A48]">Delete vault</div>
                  <div className="mt-0.5 text-xs text-[#5E657A]">
                    Permanently erase your encrypted vault and key config
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm((v) => !v)}
                  className="text-xs font-medium text-[#B94A48] hover:underline cursor-pointer"
                >
                  {showDeleteConfirm ? 'Cancel' : 'Delete ↗'}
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
                    disabled={deleteConfirmText !== 'DELETE MY VAULT' || deleting}
                    className="rounded-lg bg-[#B94A48] px-4 py-2 text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
                  >
                    {deleting ? 'Deleting...' : 'Permanently delete'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="divide-y divide-[#171D30]/10">
            <div className="flex items-center justify-between py-5">
              <div className="text-xs text-[#5E657A]">Account holder</div>
              <div className="text-sm font-medium text-[#171D30]">{userDisplay.name}</div>
            </div>
            {userDisplay.email && (
              <div className="flex items-center justify-between py-5">
                <div className="text-xs text-[#5E657A]">Email</div>
                <div className="font-mono text-xs text-[#171D30]">{userDisplay.email}</div>
              </div>
            )}
            <div className="flex items-center justify-between py-5">
              <div className="text-xs text-[#5E657A]">Authentication provider</div>
              <div className="text-xs font-medium uppercase tracking-wider text-[#304DA8]">
                {userDisplay.providerLabel}
              </div>
            </div>
            <div className="flex items-center justify-between py-5">
              <div>
                <div className="text-sm font-medium text-[#171D30]">Account session</div>
                <div className="mt-0.5 text-xs text-[#5E657A]">
                  Clears decrypted memory key and signs out
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
              >
                <span>Sign out</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Appearance Tab */}
        {activeTab === 'appearance' && (
          <div className="divide-y divide-[#171D30]/10">
            {[
              {
                id: 'light' as const,
                title: 'Editorial light',
                desc: 'Clean paper white, soft periwinkle, and ink typography',
              },
              {
                id: 'dark' as const,
                title: 'Midnight dark',
                desc: 'Low-glare midnight navy workspace surface',
              },
              {
                id: 'system' as const,
                title: 'Match system',
                desc: 'Follow your operating system appearance preference',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSavePrefs({ ...preferences, theme: opt.id })}
                className="flex w-full items-center justify-between py-5 text-left cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-[#171D30]">{opt.title}</div>
                  <div className="mt-0.5 text-xs text-[#5E657A]">{opt.desc}</div>
                </div>
                <span
                  className={`text-xs font-medium ${
                    themePref === opt.id ? 'text-[#304DA8]' : 'text-[#5E657A]'
                  }`}
                >
                  {themePref === opt.id ? 'Active' : 'Select'}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Backups Tab */}
        {activeTab === 'backups' && (
          <div className="divide-y divide-[#171D30]/10">
            <form onSubmit={handleExportBackup} className="py-5 space-y-4">
              <div>
                <div className="text-sm font-medium text-[#171D30]">Export encrypted backup</div>
                <div className="mt-0.5 text-xs text-[#5E657A]">
                  Generates an AES-256-GCM encrypted `.lok-backup.json` file of all {items.length}{' '}
                  entries.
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
                  className="rounded-lg bg-[#18213B] px-4 py-2 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] cursor-pointer"
                >
                  Export ↗
                </button>
              </div>
            </form>

            <form onSubmit={handleImportBackup} className="py-5 space-y-4">
              <div>
                <div className="text-sm font-medium text-[#171D30]">Import encrypted backup</div>
                <div className="mt-0.5 text-xs text-[#5E657A]">
                  Decrypt a `.lok-backup.json` file locally and merge it into your vault.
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
                className="block w-full text-xs text-[#5E657A]"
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
                  className="rounded-lg border border-[#171D30]/15 px-4 py-2 text-xs font-medium text-[#171D30] hover:bg-[#F6F7FA] cursor-pointer"
                >
                  Import & merge
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
