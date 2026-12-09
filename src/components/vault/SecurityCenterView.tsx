import React, { useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import type { VaultSecurityReport } from '../../lib/security/passwordAnalysis';
import {
  scanVaultPasswordsForBreaches,
  type VaultBreachScanSummary,
} from '../../lib/security/breachCheck';
import { ServiceIcon } from '../branding/LokLogo';

interface SecurityCenterViewProps {
  items: VaultItem[];
  report: VaultSecurityReport;
  autoLockMinutes: number;
  revealDurationSeconds: number;
  onInspectItem: (item: VaultItem) => void;
  onOpenSettings: () => void;
}

export const SecurityCenterView: React.FC<SecurityCenterViewProps> = ({
  items,
  report,
  autoLockMinutes,
  revealDurationSeconds,
  onInspectItem,
  onOpenSettings,
}) => {
  const [hibpOptIn, setHibpOptIn] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [breachSummary, setBreachSummary] = useState<VaultBreachScanSummary | null>(null);
  const [breachError, setBreachError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const prefixCacheRef = useRef<Map<string, string>>(new Map());

  const strongRatio =
    report.credentialsWithPasswords > 0
      ? Math.round((report.strongPasswordCount / report.credentialsWithPasswords) * 100)
      : 100;

  const handleRunBreachCheck = async () => {
    if (!hibpOptIn || scanning) return;
    setBreachError(null);
    const activeWithSecrets = items
      .filter((i) => !i.trashedAt && Boolean(i.password))
      .map((i) => ({ itemId: i.id, title: i.title, password: i.password }));

    if (activeWithSecrets.length === 0) {
      setBreachSummary({
        checkedAt: new Date().toISOString(),
        uniqueSecretsChecked: 0,
        compromisedItems: [],
      });
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setScanning(true);
    setProgress({ done: 0, total: activeWithSecrets.length });

    try {
      const summary = await scanVaultPasswordsForBreaches({
        entries: activeWithSecrets,
        prefixCache: prefixCacheRef.current,
        signal: controller.signal,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setBreachSummary(summary);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setBreachError(
          err instanceof Error
            ? err.message
            : 'Unable to complete Have I Been Pwned range check.'
        );
      }
    } finally {
      abortRef.current = null;
      setScanning(false);
      setProgress(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121214] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
              SECURITY CENTER
            </p>
            <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#171D30] dark:text-[#F4F4F5]">
              Vault health &amp; breach check.
            </h1>
            <p className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">
              Analyzed locally in browser memory from your decrypted entries.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
          >
            <span>Security settings</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Hairline summary row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 border-t border-b border-[#171D30]/10 dark:border-white/12 py-5">
          <div>
            <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">Health score</div>
            <div className="mt-1 font-serif text-3xl text-[#304DA8] dark:text-[#8FA6FF] tabular-nums">
              {report.healthScore}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">Strong</div>
            <div className="mt-1 font-serif text-3xl text-[#171D30] dark:text-[#F4F4F5] tabular-nums">
              {report.credentialsWithPasswords === 0 ? '—' : `${strongRatio}%`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">Weak</div>
            <div className="mt-1 font-serif text-3xl text-[#E77A48] tabular-nums">
              {report.weakItems.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">Reused</div>
            <div className="mt-1 font-serif text-3xl text-[#171D30] dark:text-[#F4F4F5] tabular-nums">
              {report.reusedItemCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">Older &gt;180d</div>
            <div className="mt-1 font-serif text-3xl text-[#171D30] dark:text-[#F4F4F5] tabular-nums">
              {report.oldItems.length}
            </div>
          </div>
        </div>

        {/* Opt-in K-Anonymity Data Breach Check */}
        <section className="space-y-4 border-b border-[#171D30]/10 dark:border-white/12 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-lg">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#304DA8] dark:text-[#8FA6FF]">
                Exposed password check (k-anonymity)
              </h2>
              <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                Checks whether stored passwords appear in known public Have I Been Pwned datasets by
                sending only the first 5 characters of a local SHA-1 hash with padding—never your
                full password, titles, URLs, or email address.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {scanning ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#171D30]/20 dark:border-white/20 px-3 py-1.5 text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] hover:bg-[#F6F7FA] dark:hover:bg-white/8 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancel ({progress?.done ?? 0}/{progress?.total ?? 0})</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!hibpOptIn}
                  onClick={handleRunBreachCheck}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-4 py-2 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] disabled:opacity-45 cursor-pointer"
                >
                  <span>Check passwords</span>
                </button>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#5E657A] dark:text-[#A1A1AA] cursor-pointer">
            <input
              type="checkbox"
              checked={hibpOptIn}
              onChange={(e) => setHibpOptIn(e.target.checked)}
              className="h-4 w-4 accent-[#304DA8]"
            />
            <span>
              Allow querying 5-character SHA-1 hash prefixes against api.pwnedpasswords.com
            </span>
          </label>

          {scanning && (
            <div className="flex items-center gap-2 text-xs text-[#304DA8] dark:text-[#8FA6FF]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Comparing padded SHA-1 suffix ranges locally...</span>
            </div>
          )}

          {breachError && (
            <div className="border-l-2 border-[#B94A48] pl-3 py-1 text-xs text-[#B94A48]">
              {breachError}
            </div>
          )}

          {breachSummary && (
            <div className="space-y-3 pt-1">
              {breachSummary.compromisedItems.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#304DA8] dark:text-[#8FA6FF]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    None of your {breachSummary.uniqueSecretsChecked} unique checked passwords
                    appeared in known HIBP password datasets.
                  </span>
                </div>
              ) : (
                <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12">
                  {breachSummary.compromisedItems.map((hit) => {
                    const matchedItem = items.find((i) => i.id === hit.itemId);
                    return (
                      <div
                        key={hit.itemId}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ShieldAlert className="h-4 w-4 text-[#B94A48] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-medium text-[#171D30] dark:text-[#F4F4F5] truncate">{hit.title}</div>
                            <div className="text-[#B94A48]">
                              This password appeared {hit.count.toLocaleString()} times in known
                              breach datasets (this does not necessarily mean this specific account
                              was hacked).
                            </div>
                          </div>
                        </div>
                        {matchedItem && (
                          <button
                            type="button"
                            onClick={() => onInspectItem(matchedItem)}
                            className="font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline shrink-0 cursor-pointer"
                          >
                            Rotate ↗
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Weak Passwords */}
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#5E657A] dark:text-[#A1A1AA]">
            Weak passwords ({report.weakItems.length})
          </h2>
          {report.weakItems.length === 0 ? (
            <div className="flex items-center gap-2 border-b border-[#171D30]/10 dark:border-white/12 pb-4 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
              <CheckCircle2 className="h-4 w-4 text-[#304DA8] dark:text-[#8FA6FF]" aria-hidden="true" />
              <span>No weak passwords found across your active items.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12">
              {report.weakItems.map(({ item, reason, entropyBits }) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ServiceIcon
                      title={item.title}
                      category={item.category}
                      brandId={item.brandId}
                      websiteUrl={item.websiteUrl}
                      customLogoDataUrl={item.customLogoDataUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#5E657A] dark:text-[#A1A1AA] truncate">
                        {reason} · ~{entropyBits} bits
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline shrink-0 cursor-pointer"
                  >
                    Update ↗
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reused Passwords */}
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#5E657A] dark:text-[#A1A1AA]">
            Reused secrets ({report.reusedGroups.length} groups)
          </h2>
          {report.reusedGroups.length === 0 ? (
            <div className="flex items-center gap-2 border-b border-[#171D30]/10 dark:border-white/12 pb-4 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
              <CheckCircle2 className="h-4 w-4 text-[#304DA8] dark:text-[#8FA6FF]" aria-hidden="true" />
              <span>Every entry uses a unique secret.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12">
              {report.reusedGroups.map((group, idx) => (
                <div key={idx} className="py-3 space-y-2">
                  <div className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">Shared across {group.count} entries</div>
                  <div className="flex flex-wrap gap-3">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectItem(item)}
                        className="text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Duplicate Accounts & Aging Secrets */}
        {report.duplicateGroups.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#5E657A] dark:text-[#A1A1AA]">
              Duplicate credentials ({report.duplicateGroups.length} pairs)
            </h2>
            <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12">
              {report.duplicateGroups.map((dup) => (
                <div key={dup.accountKey} className="py-3 space-y-1.5">
                  <div className="text-xs font-mono text-[#5E657A] dark:text-[#A1A1AA]">{dup.accountKey}</div>
                  <div className="flex flex-wrap gap-3">
                    {dup.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectItem(item)}
                        className="text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {report.oldItems.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#5E657A] dark:text-[#A1A1AA]">
              Aging secrets &gt; 180 days ({report.oldItems.length})
            </h2>
            <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12">
              {report.oldItems.map(({ item, daysOld }) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="text-xs">
                    <span className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{item.title}</span>{' '}
                    <span className="text-[#5E657A] dark:text-[#A1A1AA]">· unchanged for {daysOld} days</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
                  >
                    Review ↗
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active Protection Policy */}
        <section className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12 text-xs">
          <div className="flex items-center justify-between py-3">
            <span className="text-[#5E657A] dark:text-[#A1A1AA]">Auto-lock inactivity</span>
            <span className="font-mono text-[#171D30] dark:text-[#F4F4F5]">{autoLockMinutes} min</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#5E657A] dark:text-[#A1A1AA]">Auto-mask delay</span>
            <span className="font-mono text-[#171D30] dark:text-[#F4F4F5]">{revealDurationSeconds} sec</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#5E657A] dark:text-[#A1A1AA]">Local encryption</span>
            <span className="font-mono text-[#171D30] dark:text-[#F4F4F5]">AES-256-GCM · PBKDF2-SHA256</span>
          </div>
        </section>
      </div>
    </div>
  );
};
