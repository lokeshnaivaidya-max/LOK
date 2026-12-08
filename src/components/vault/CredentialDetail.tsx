import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CopyPlus,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderInput,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import type { CustomCollection, VaultItem } from '../../types/vault';
import { maskCardNumber, sanitizeExternalUrl } from '../../lib/security/validation';
import { estimatePasswordStrength } from '../../lib/crypto/passwordGenerator';
import { ServiceMonogramBadge } from '../branding/LokLogo';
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
  onCopyField: (value: string, label: string) => void;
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
  onCopyField,
  onBackMobile,
}) => {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset reveal state when switching credentials
  useEffect(() => {
    setRevealedKeys({});
    setConfirmDelete(false);
    setCopiedKey(null);
  }, [item?.id]);

  // Automatically mask any revealed secrets after configurable timeout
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
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div className="max-w-xs space-y-2">
          <p className="font-serif text-2xl text-[#191919] dark:text-[#F4F4F0]">
            Select an entry
          </p>
          <p className="text-xs leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
            Choose a credential from the list or press{' '}
            <span className="font-mono">Cmd/Ctrl + K</span> to jump directly to any secret.
          </p>
        </div>
      </div>
    );
  }

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = (key: string, value: string, label: string) => {
    onCopyField(value, label);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1600);
  };

  const safeUrl = sanitizeExternalUrl(item.websiteUrl);
  const strength = item.password ? estimatePasswordStrength(item.password) : null;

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
        className="flex items-start justify-between gap-3 py-3 border-b border-[#191919]/8 dark:border-[#F4F4F0]/8 last:border-b-0"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">{label}</div>
          <div className="mt-1 break-all text-sm text-[#191919] dark:text-[#F4F4F0]">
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
        <div className="flex shrink-0 items-center gap-1 pt-1">
          {sensitive && (
            <button
              type="button"
              onClick={() => toggleReveal(key)}
              aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
              className="rounded-lg p-1.5 text-[#777B72] hover:bg-[#191919]/6 hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:bg-[#F4F4F0]/8 dark:hover:text-[#F4F4F0] cursor-pointer"
            >
              {revealed ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCopy(key, value, label)}
            aria-label={`Copy ${label}`}
            className="rounded-lg p-1.5 text-[#777B72] hover:bg-[#191919]/6 hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:bg-[#F4F4F0]/8 dark:hover:text-[#F4F4F0] cursor-pointer"
          >
            {copiedKey === key ? (
              <Check className="h-3.5 w-3.5 text-[#6A8E68] dark:text-[#B8C9B7]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        {onBackMobile && (
          <button
            type="button"
            onClick={onBackMobile}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] md:hidden cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to list</span>
          </button>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ServiceMonogramBadge title={item.title} category={item.category} size="lg" />
            <div className="min-w-0">
              <h2 className="font-serif text-3xl text-[#191919] dark:text-[#F4F4F0] truncate">
                {item.title}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#777B72] dark:text-[#A4AAA1]">
                <span>{CATEGORY_LABELS[item.category]}</span>
                {item.accountName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.accountName}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!item.trashedAt ? (
              <>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(item)}
                  aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
                >
                  <Star
                    className={`h-4 w-4 ${
                      item.favorite
                        ? 'fill-[#191919] text-[#191919] dark:fill-[#B8C9B7] dark:text-[#B8C9B7]'
                        : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 px-3 py-1.5 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(item)}
                  aria-label="Duplicate credential"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
                >
                  <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveToTrash(item.id)}
                  aria-label="Move to trash"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 text-[#B94A48] hover:bg-[#B94A48]/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onRestoreFromTrash(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#191919]/14 dark:border-[#F4F4F0]/14 px-3 py-1.5 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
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
                  <span>Delete Permanently</span>
                </button>
              </>
            )}
          </div>
        </div>

        {confirmDelete && (
          <div className="rounded-xl border border-[#B94A48]/40 bg-[#B94A48]/8 p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#191919] dark:text-[#F4F4F0]">
              Permanently erase “{item.title}”? This cannot be undone.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-[#191919]/15 dark:border-[#F4F4F0]/15 px-3 py-1 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onPermanentDelete(item.id)}
                className="rounded-lg bg-[#B94A48] px-3 py-1 text-xs font-medium text-white cursor-pointer"
              >
                Confirm Erase
              </button>
            </div>
          </div>
        )}

        {/* Primary Fields Card */}
        <div className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] px-5 py-1">
          {renderField('username', 'Username', item.username, { mono: true })}
          {renderField('email', 'Email', item.email, { mono: true })}
          {renderField('password', 'Password', item.password, { sensitive: true })}
          {renderField('bankName', 'Bank Name', item.bankName)}
          {renderField('accountNumber', 'Account Number', item.accountNumber, {
            sensitive: true,
          })}
          {renderField('routingCode', 'Routing / Sort Code', item.routingCode, { mono: true })}
          {renderField('cardholderName', 'Cardholder Name', item.cardholderName)}
          {renderField('cardNumber', 'Card Number', item.cardNumber, {
            sensitive: true,
            maskedOverride: item.cardNumber ? maskCardNumber(item.cardNumber) : undefined,
          })}
          {renderField('expirationDate', 'Expiration Date', item.expirationDate, { mono: true })}
          {renderField('cardBrand', 'Network', item.cardBrand)}
          {renderField('wifiSsid', 'Wi-Fi Network (SSID)', item.wifiSsid, { mono: true })}
          {renderField('wifiSecurity', 'Security Protocol', item.wifiSecurity)}
          {renderField('apiKey', 'API Key', item.apiKey, { sensitive: true })}
          {renderField('accessToken', 'Access Token', item.accessToken, { sensitive: true })}
          {renderField('databaseUri', 'Database Connection URI', item.databaseUri, {
            sensitive: true,
          })}
          {renderField('sshKey', 'SSH Private Key / Fingerprint', item.sshKey, { sensitive: true })}
          {renderField('recoveryCodes', 'Recovery Codes', item.recoveryCodes, { sensitive: true })}
          {renderField('envVariables', 'Environment Variables', item.envVariables, {
            sensitive: true,
          })}
          {renderField('licenseKey', 'License Key', item.licenseKey, { sensitive: true })}
          {renderField('institution', 'Institution', item.institution)}
          {renderField('studentId', 'Student ID', item.studentId, { mono: true })}
          {renderField('gamingPlatform', 'Gaming Platform', item.gamingPlatform)}
          {renderField('gamertag', 'Gamertag / Handle', item.gamertag, { mono: true })}
          {renderField('fullName', 'Full Name', item.fullName)}
          {renderField('phone', 'Phone', item.phone, { mono: true })}
          {renderField('address', 'Address', item.address)}

          {safeUrl && (
            <div className="flex items-center justify-between gap-3 py-3 border-b border-[#191919]/8 dark:border-[#F4F4F0]/8 last:border-b-0">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">
                  Website
                </div>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#191919] dark:text-[#B8C9B7] hover:underline break-all"
                >
                  <span>{safeUrl}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('websiteUrl', safeUrl, 'Website URL')}
                aria-label="Copy Website URL"
                className="rounded-lg p-1.5 text-[#777B72] hover:bg-[#191919]/6 dark:text-[#A4AAA1] dark:hover:bg-[#F4F4F0]/8 cursor-pointer"
              >
                {copiedKey === 'websiteUrl' ? (
                  <Check className="h-3.5 w-3.5 text-[#6A8E68] dark:text-[#B8C9B7]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {item.customFields.map((field) =>
            renderField(`cf_${field.id}`, field.label, field.value, {
              sensitive: field.sensitive,
              mono: field.sensitive,
            })
          )}
        </div>

        {/* Strength + Collection Assignment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {strength && (
            <div className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
              <div className="text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">
                Local Strength Estimate
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-sm font-medium">{strength.label}</span>
                <span className="font-mono text-xs text-[#777B72] dark:text-[#A4AAA1] tabular-nums">
                  ~{strength.entropyBits} bits
                </span>
              </div>
              <p className="mt-1 text-xs text-[#777B72] dark:text-[#A4AAA1]">{strength.guidance}</p>
            </div>
          )}

          <div className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
            <label
              htmlFor="detail-collection-select"
              className="flex items-center gap-1.5 text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]"
            >
              <FolderInput className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Collection</span>
            </label>
            <select
              id="detail-collection-select"
              value={item.collectionId ?? ''}
              onChange={(e) => onMoveToCollection(item.id, e.target.value || null)}
              className="mt-2 w-full rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 bg-[#F5F3E9]/70 dark:bg-[#101110] px-2.5 py-1.5 text-xs text-[#191919] dark:text-[#F4F4F0]"
            >
              <option value="">No collection</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Notes & Tags */}
        {(item.notes || item.tags.length > 0) && (
          <div className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5 space-y-3">
            {item.notes && (
              <div>
                <div className="text-[11px] font-medium text-[#777B72] dark:text-[#A4AAA1]">
                  Private Notes
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#191919] dark:text-[#F4F4F0]">
                  {item.notes}
                </p>
              </div>
            )}
            {item.tags.length > 0 && (
              <div className="pt-2 border-t border-[#191919]/8 dark:border-[#F4F4F0]/8 text-xs text-[#777B72] dark:text-[#A4AAA1]">
                Tags: {item.tags.join(' · ')}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777B72] dark:text-[#A4AAA1] font-mono tabular-nums">
          <span>
            Updated {new Date(item.updatedAt).toLocaleString()} · Rev {item.revision}
          </span>
          <span>Auto-masks in {revealDurationSeconds}s when revealed</span>
        </div>
      </div>
    </div>
  );
};
