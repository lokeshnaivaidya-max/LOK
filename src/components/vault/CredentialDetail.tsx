import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Edit3,
  History,
  MoreHorizontal,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import type { CustomCollection, VaultItem } from '../../types/vault';
import { getTrashRetention } from '../../lib/vault/trashRetention';
import { maskCardNumber, sanitizeExternalUrl } from '../../lib/security/validation';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { useEscapeLayer, useShortcutPlatform } from '../../hooks/useKeyboardShortcuts';
import { getShortcutCompactBadge } from '../../lib/keyboard/shortcuts';
import { ServiceIcon } from '../branding/LokLogo';
import { RevealCipherText } from '../motion/MotionPrimitives';
import { CATEGORY_LABELS } from './VaultSidebar';

interface CredentialDetailProps {
  item: VaultItem | null;
  collections: CustomCollection[];
  revealDurationSeconds: number;
  onEdit: (item: VaultItem) => void;
  onDuplicate: (item: VaultItem) => void;
  onToggleFavorite: (item: VaultItem) => void;
  onMoveToCollection: (itemId: string, collectionId: string | null) => void;
  onMoveToTrash: (itemId: string) => void;
  onRestoreFromTrash: (itemId: string) => void;
  onPermanentDelete: (itemId: string) => void;
  onDeleteHistoryEntry?: (itemId: string, entryId: string) => void;
  onCopyField: (value: string, label: string) => void | boolean | Promise<void | boolean>;
  readOnly?: boolean;
  onBackMobile?: () => void;
}

export const CredentialDetail: React.FC<CredentialDetailProps> = ({
  item,
  collections,
  revealDurationSeconds,
  onEdit,
  onDuplicate,
  onToggleFavorite,
  onMoveToCollection,
  onMoveToTrash,
  onRestoreFromTrash,
  onPermanentDelete,
  onDeleteHistoryEntry,
  onCopyField,
  readOnly = false,
  onBackMobile,
}) => {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const shortcutPlatform = useShortcutPlatform();
  const searchShortcutBadge = getShortcutCompactBadge('open_search', shortcutPlatform);

  useEscapeLayer('credential-detail-confirm-delete', confirmDelete, 50, () =>
    setConfirmDelete(false)
  );
  useEscapeLayer('credential-detail-menu', menuOpen, 48, () => setMenuOpen(false));

  useEffect(() => {
    setRevealedKeys({});
    setConfirmDelete(false);
    setCopiedKey(null);
    setMenuOpen(false);
    setHistoryExpanded(false);
  }, [item?.id]);

  useEffect(() => {
    const anyRevealed = Object.values(revealedKeys).some(Boolean);
    if (!anyRevealed) return;
    const timer = window.setTimeout(() => {
      setRevealedKeys({});
    }, revealDurationSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [revealedKeys, revealDurationSeconds]);

  if (!item) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center bg-[#FFFFFF] dark:bg-[#121212]">
        <div className="max-w-xs space-y-2">
          <p className="font-serif text-3xl text-[#090909] dark:text-[#FFFFFF]">Select an item.</p>
          <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
            Pick any entry from the list or press{' '}
            <span className="font-mono text-[#090909] dark:text-[#FFFFFF]">
              {searchShortcutBadge}
            </span>{' '}
            to search your vault.
          </p>
        </div>
      </div>
    );
  }

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async (key: string, value: string, label: string) => {
    if ((await onCopyField(value, label)) === false) return;
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1600);
  };

  const safeUrl = sanitizeExternalUrl(item.websiteUrl);
  const trashRetention = getTrashRetention(item.trashedAt);
  const strength = item.password ? estimatePasswordStrength(item.password) : null;
  const activeCollectionName = collections.find((c) => c.id === item.collectionId)?.name;

  const renderField = (
    key: string,
    label: string,
    value: string | undefined,
    opts?: { sensitive?: boolean; mono?: boolean; maskedOverride?: string }
  ) => {
    if (!value) return null;
    const sensitive = opts?.sensitive ?? false;
    const revealed = !sensitive || Boolean(revealedKeys[key]);

    return (
      <div
        key={key}
        className="flex items-end justify-between gap-4 border-b border-[#090909]/10 dark:border-white/12 py-4"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-[#535353] dark:text-[#BBBBBB]">{label}</div>
          <div className="mt-1 break-all text-sm text-[#090909] dark:text-[#FFFFFF]">
            {sensitive ? (
              opts?.maskedOverride && !revealed ? (
                <span className="font-mono">{opts.maskedOverride}</span>
              ) : (
                <RevealCipherText value={value} revealed={revealed} />
              )
            ) : (
              <span className={opts?.mono ? 'font-mono text-[13px]' : ''}>{value}</span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-[#333333] dark:text-[#DDDDDD]">
          {sensitive && (
            <>
              <button
                type="button"
                onClick={() => toggleReveal(key)}
                className="hover:underline cursor-pointer"
              >
                {revealed ? 'Hide' : 'Show'}
              </button>
              <span className="text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <button
            type="button"
            onClick={() => handleCopy(key, value, label)}
            className="hover:underline cursor-pointer"
          >
            {copiedKey === key ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121212] px-6 py-7 sm:px-10">
      <div className="mx-auto max-w-xl space-y-6">
        {onBackMobile && (
          <button
            type="button"
            onClick={onBackMobile}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to list</span>
          </button>
        )}

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ServiceIcon
              title={item.title}
              category={item.category}
              brandId={item.brandId}
              websiteUrl={item.websiteUrl}
              customLogoDataUrl={item.customLogoDataUrl}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="font-serif text-3xl sm:text-[2.1rem] leading-tight text-[#090909] dark:text-[#FFFFFF] truncate">
                {item.title}
              </h2>
              <div className="mt-0.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                {activeCollectionName || CATEGORY_LABELS[item.category]} /{' '}
                {item.type === 'developer'
                  ? item.category === 'api_keys'
                    ? 'API key'
                    : 'Developer'
                  : item.type === 'note'
                    ? 'Secure note'
                    : 'Login'}
              </div>
            </div>
          </div>

          <div className="relative flex items-center gap-2 shrink-0">
            {readOnly ? null : !item.trashedAt ? (
              <>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(item)}
                  aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#535353] dark:text-[#BBBBBB] hover:bg-[#FFFFFF] dark:hover:bg-white/8 hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
                >
                  <Star
                    className={`h-4 w-4 ${
                      item.favorite ? 'fill-[#909090] text-[#909090]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#090909]/12 dark:border-white/14 px-3 py-1.5 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="More item actions"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#535353] dark:text-[#BBBBBB] hover:bg-[#FFFFFF] dark:hover:bg-white/8 hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-10 z-20 w-44 rounded-lg border border-[#090909]/12 dark:border-white/14 bg-[#FFFFFF] dark:bg-[#121212] py-1 shadow-md text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDuplicate(item);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
                    >
                      <CopyPlus className="h-3.5 w-3.5 text-[#535353] dark:text-[#BBBBBB]" />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onMoveToTrash(item.id);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#B94A48] dark:text-[#F87171] hover:bg-[#B94A48]/8 dark:hover:bg-[#F87171]/12 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Move to trash</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onRestoreFromTrash(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#090909]/15 dark:border-white/16 px-3 py-1.5 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B94A48] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete permanently</span>
                </button>
              </>
            )}
          </div>
        </div>

        {item.trashedAt && (
          <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]" role="status">
            {trashRetention?.eligibleForDeletion
              ? '30-day recovery window passed. This encrypted item remains available until you explicitly delete it.'
              : trashRetention
                ? `${trashRetention.daysRemaining} day(s) remaining in the 30-day recovery window. Restore at any time before permanent deletion.`
                : 'This encrypted item can be restored until permanently deleted.'}
          </p>
        )}
        {confirmDelete && (
          <div className="border-l-2 border-[#B94A48] dark:border-[#F87171] pl-4 py-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#090909] dark:text-[#FFFFFF]">
              Permanently erase “{item.title}”? This cannot be undone.
            </p>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onPermanentDelete(item.id)}
                className="font-medium text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
              >
                Confirm erase
              </button>
            </div>
          </div>
        )}

        {/* Open Underline Fields (Zero boxes) */}
        <div className="border-t border-[#090909]/10 dark:border-white/12">
          {renderField('username', 'Username', item.username, { mono: true })}
          {renderField('email', 'Email', item.email, { mono: true })}
          {renderField('password', 'Password', item.password, { sensitive: true })}
          {renderField('bankName', 'Bank name', item.bankName)}
          {renderField('accountNumber', 'Account number', item.accountNumber, {
            sensitive: true,
          })}
          {renderField('routingCode', 'Routing / sort code', item.routingCode, { mono: true })}
          {renderField('cardholderName', 'Cardholder name', item.cardholderName)}
          {renderField('cardNumber', 'Card number', item.cardNumber, {
            sensitive: true,
            maskedOverride: item.cardNumber ? maskCardNumber(item.cardNumber) : undefined,
          })}
          {renderField('expirationDate', 'Expiration date', item.expirationDate, { mono: true })}
          {renderField('cardBrand', 'Network', item.cardBrand)}
          {renderField('wifiSsid', 'Wi-Fi network (SSID)', item.wifiSsid, { mono: true })}
          {renderField('wifiSecurity', 'Security protocol', item.wifiSecurity)}
          {renderField('apiKey', 'API key', item.apiKey, { sensitive: true })}
          {renderField('accessToken', 'Access token', item.accessToken, { sensitive: true })}
          {renderField('databaseUri', 'Database URI', item.databaseUri, { sensitive: true })}
          {renderField('sshKey', 'SSH key', item.sshKey, { sensitive: true })}
          {renderField('recoveryCodes', 'Recovery codes', item.recoveryCodes, { sensitive: true })}
          {renderField('envVariables', 'Environment variables', item.envVariables, {
            sensitive: true,
          })}
          {renderField('licenseKey', 'License key', item.licenseKey, { sensitive: true })}
          {renderField('institution', 'Institution', item.institution)}
          {renderField('studentId', 'Student ID', item.studentId, { mono: true })}
          {renderField('gamingPlatform', 'Platform', item.gamingPlatform)}
          {renderField('gamertag', 'Gamertag', item.gamertag, { mono: true })}
          {renderField('fullName', 'Full name', item.fullName)}
          {renderField('phone', 'Phone', item.phone, { mono: true })}
          {renderField('address', 'Address', item.address)}

          {safeUrl && (
            <div className="flex items-end justify-between gap-4 border-b border-[#090909]/10 dark:border-white/12 py-4">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#535353] dark:text-[#BBBBBB]">Website</div>
                <div className="mt-1 text-sm text-[#090909] dark:text-[#FFFFFF] break-all">
                  {safeUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                </div>
              </div>
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline shrink-0"
              >
                <span>Open</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}

          {item.customFields.map((field) =>
            renderField(`cf_${field.id}`, field.label, field.value, {
              sensitive: field.sensitive,
              mono: field.sensitive,
            })
          )}

          {item.notes && (
            <div className="border-b border-[#090909]/10 dark:border-white/12 py-4">
              <div className="text-[11px] font-medium text-[#535353] dark:text-[#BBBBBB]">Notes</div>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#090909] dark:text-[#FFFFFF]">
                {item.notes}
              </p>
            </div>
          )}

          {!readOnly && collections.length > 0 && (
            <div className="flex items-center justify-between gap-4 border-b border-[#090909]/10 dark:border-white/12 py-4">
              <label
                htmlFor="detail-collection-select"
                className="text-[11px] font-medium text-[#535353] dark:text-[#BBBBBB]"
              >
                Collection
              </label>
              <select
                id="detail-collection-select"
                value={item.collectionId ?? ''}
                onChange={(e) => onMoveToCollection(item.id, e.target.value || null)}
                className="bg-transparent text-xs font-medium text-[#333333] dark:text-[#DDDDDD] focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-[#121212] text-[#090909] dark:text-[#FFFFFF]">None</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id} className="bg-white dark:bg-[#121212] text-[#090909] dark:text-[#FFFFFF]">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {item.passwordHistory && item.passwordHistory.length > 0 && (
            <div className="border-b border-[#090909]/10 dark:border-white/12 py-4 space-y-3">
              <button
                type="button"
                onClick={() => setHistoryExpanded((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Password history ({item.passwordHistory.length})</span>
                </span>
                {historyExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {historyExpanded && (
                <div className="divide-y divide-[#090909]/8 dark:divide-white/10 border-t border-[#090909]/8 dark:border-white/10 pt-1">
                  {item.passwordHistory.map((entry) => {
                    const key = `hist_${entry.id}`;
                    const revealed = Boolean(revealedKeys[key]);
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-4 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-mono text-[#535353] dark:text-[#BBBBBB]">
                            Replaced {new Date(entry.changedAt).toLocaleString()}
                          </div>
                          <div className="mt-0.5 break-all text-xs text-[#090909] dark:text-[#FFFFFF]">
                            <RevealCipherText value={entry.password} revealed={revealed} />
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]">
                          <button
                            type="button"
                            onClick={() => toggleReveal(key)}
                            className="hover:underline cursor-pointer"
                          >
                            {revealed ? 'Hide' : 'Show'}
                          </button>
                          <span className="text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(key, entry.password, 'Previous password')
                            }
                            className="hover:underline cursor-pointer"
                          >
                            {copiedKey === key ? 'Copied' : 'Copy'}
                          </button>
                          {onDeleteHistoryEntry && (
                            <>
                              <span className="text-[#535353] dark:text-[#BBBBBB]" aria-hidden="true">
                                ·
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteHistoryEntry(item.id, entry.id)}
                                className="text-[#B94A48] dark:text-[#F87171] hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#535353] dark:text-[#BBBBBB]">
          <span>
            Updated {new Date(item.updatedAt).toLocaleDateString()}
            {strength ? ` · ${strength.label}` : ''}
          </span>
          <span className="font-mono">
            Auto-masks in {revealDurationSeconds}s
          </span>
        </div>
      </div>
    </div>
  );
};
