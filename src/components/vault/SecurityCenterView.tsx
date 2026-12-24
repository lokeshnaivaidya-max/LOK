import React, { useEffect, useRef, useState } from 'react';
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
  const [issueFilter, setIssueFilter] = useState('all');
  const [hibpOptIn, setHibpOptIn] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [breachSummary, setBreachSummary] = useState<VaultBreachScanSummary | null>(null);
  const [breachError, setBreachError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const prefixCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    setBreachSummary(null); setBreachError(null); setScanning(false); setProgress(null);
    return () => { abortRef.current?.abort(); abortRef.current = null; prefixCacheRef.current.clear(); };
  }, [items]);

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
      if (!controller.signal.aborted) setBreachSummary(summary);
    } catch (err) {
      if (!controller.signal.aborted && !(err instanceof DOMException && err.name === 'AbortError')) {
        setBreachError(
          err instanceof Error
            ? err.message
            : 'Unable to complete exposed password check.'
        );
      }
    } finally {
      if (abortRef.current === controller) { abortRef.current = null; setScanning(false); setProgress(null); }
    }
  };

  return (
    <div className="lok-tool h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121212] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
              SECURITY CENTER
            </p>
            <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#090909] dark:text-[#FFFFFF]">
              Vault health &amp; breach check.
            </h1>
            <p className="text-xs text-[#535353] dark:text-[#BBBBBB]">
              Analyzed locally in browser memory from your decrypted entries.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
          >
            <span>Security settings</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Hairline summary row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 border-t border-b border-[#090909]/10 dark:border-white/12 py-5">
          <div>
            <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">Health score</div>
            <div className="mt-1 font-serif text-3xl text-[#333333] dark:text-[#DDDDDD] tabular-nums">
              {report.credentialsWithPasswords ? report.healthScore : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">Strong</div>
            <div className="mt-1 font-serif text-3xl text-[#090909] dark:text-[#FFFFFF] tabular-nums">
              {report.credentialsWithPasswords === 0 ? '—' : `${strongRatio}%`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">Weak</div>
            <div className="mt-1 font-serif text-3xl text-[#909090] tabular-nums">
              {report.weakItems.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">Reused</div>
            <div className="mt-1 font-serif text-3xl text-[#090909] dark:text-[#FFFFFF] tabular-nums">
              {report.reusedItemCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">Older &gt;180d</div>
            <div className="mt-1 font-serif text-3xl text-[#090909] dark:text-[#FFFFFF] tabular-nums">
              {report.oldItems.length}
            </div>
          </div>
        </div>

        <p className="text-xs text-[#535353] dark:text-[#BBBBBB]">Score = percentage of checked passwords not flagged as weak or reused by local heuristics. Age and duplicate records are informational. Exposure checks are separate; this score is not a security certification.</p>
        <label className="flex flex-wrap items-center gap-3 text-sm">Show security issues
          <select value={issueFilter} onChange={e => setIssueFilter(e.target.value)} className="rounded-md border border-current/20 bg-transparent px-3 py-2">
            <option value="all">All issues</option><option value="weak">Weak passwords</option><option value="reused">Reused passwords</option><option value="duplicates">Duplicate accounts</option><option value="age">Password age</option><option value="exposed">Exposed passwords</option>
          </select>
        </label>
        {/* Opt-in K-Anonymity Data Breach Check */}
        <section hidden={issueFilter !== 'all' && issueFilter !== 'exposed'} className="space-y-4 border-b border-[#090909]/10 dark:border-white/12 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-lg">
              <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#333333] dark:text-[#DDDDDD]">
                Exposed password check
              </h2>
              <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                Checks whether stored passwords appear in known public data breaches—without ever
                sharing your actual passwords, titles, websites, or email address.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {scanning ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#090909]/20 dark:border-white/20 px-3 py-1.5 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancel ({progress?.done ?? 0}/{progress?.total ?? 0})</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!hibpOptIn}
                  onClick={handleRunBreachCheck}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] disabled:opacity-45 cursor-pointer"
                >
                  <span>Check passwords</span>
                </button>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#535353] dark:text-[#BBBBBB] cursor-pointer">
            <input
              type="checkbox"
              checked={hibpOptIn}
              onChange={(e) => setHibpOptIn(e.target.checked)}
              className="h-4 w-4 accent-[#333333] dark:accent-[#FFFFFF]"
            />
            <span>
              Allow checking safely for passwords exposed in known data breaches
            </span>
          </label>

          {scanning && (
            <div className="flex items-center gap-2 text-xs text-[#333333] dark:text-[#DDDDDD]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Checking against known breach lists...</span>
            </div>
          )}

          {breachError && (
            <div className="border-l-2 border-[#B94A48] dark:border-[#F87171] pl-3 py-1 text-xs text-[#B94A48] dark:text-[#F87171]">
              {breachError}
            </div>
          )}

          {breachSummary && (
            <div className="space-y-3 pt-1">
              {breachSummary.compromisedItems.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#333333] dark:text-[#DDDDDD]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    None of your {breachSummary.uniqueSecretsChecked} unique checked passwords
                    appeared in known data breach lists.
                  </span>
                </div>
              ) : (
                <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
                  {breachSummary.compromisedItems.map((hit) => {
                    const matchedItem = items.find((i) => i.id === hit.itemId);
                    return (
                      <div
                        key={hit.itemId}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ShieldAlert className="h-4 w-4 text-[#B94A48] dark:text-[#F87171] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-medium text-[#090909] dark:text-[#FFFFFF] truncate">{hit.title}</div>
                            <div className="text-[#B94A48] dark:text-[#F87171]">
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
                            className="font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline shrink-0 cursor-pointer"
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
        <section hidden={issueFilter !== 'all' && issueFilter !== 'weak'} className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#535353] dark:text-[#BBBBBB]">
            Weak passwords ({report.weakItems.length})
          </h2>
          {report.weakItems.length === 0 ? (
            <div className="flex items-center gap-2 border-b border-[#090909]/10 dark:border-white/12 pb-4 text-xs text-[#535353] dark:text-[#BBBBBB]">
              <CheckCircle2 className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
              <span>No weak passwords found across your active items.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
              {report.weakItems.map(({ item, reason }) => (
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
                      <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#535353] dark:text-[#BBBBBB] truncate">
                        {reason}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline shrink-0 cursor-pointer"
                  >
                    Update ↗
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reused Passwords */}
        <section hidden={issueFilter !== 'all' && issueFilter !== 'reused'} className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#535353] dark:text-[#BBBBBB]">
            Reused passwords ({report.reusedGroups.length} groups)
          </h2>
          {report.reusedGroups.length === 0 ? (
            <div className="flex items-center gap-2 border-b border-[#090909]/10 dark:border-white/12 pb-4 text-xs text-[#535353] dark:text-[#BBBBBB]">
              <CheckCircle2 className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
              <span>No reused passwords were found among checked entries.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
              {report.reusedGroups.map((group, idx) => (
                <div key={idx} className="py-3 space-y-2">
                  <div className="text-xs text-[#535353] dark:text-[#BBBBBB]">Shared across {group.count} entries</div>
                  <div className="flex flex-wrap gap-3">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectItem(item)}
                        className="text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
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
        {(issueFilter === 'all' || issueFilter === 'duplicates') && (
          <section className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#535353] dark:text-[#BBBBBB]">
              Duplicate credentials ({report.duplicateGroups.length} groups)
            </h2>
            <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
              {!report.duplicateGroups.length && <p className="py-3">No duplicate accounts detected.</p>}
              {report.duplicateGroups.map((dup) => (
                <div key={dup.accountKey} className="py-3 space-y-1.5">
                  <div className="text-xs font-mono text-[#535353] dark:text-[#BBBBBB]">{dup.accountKey}</div>
                  <div className="flex flex-wrap gap-3">
                    {dup.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectItem(item)}
                        className="text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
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

        {(issueFilter === 'all' || issueFilter === 'age') && (
          <section className="space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#535353] dark:text-[#BBBBBB]">
              Passwords aged 180 days or more ({report.oldItems.length})
            </h2>
            <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12">
              {!report.oldItems.length && <p className="py-3">No passwords aged 180 days or more.</p>}
              {report.oldItems.map(({ item, daysOld }) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="text-xs">
                    <span className="font-medium text-[#090909] dark:text-[#FFFFFF]">{item.title}</span>{' '}
                    <span className="text-[#535353] dark:text-[#BBBBBB]">· unchanged for {daysOld} days</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="text-xs font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
                  >
                    Review ↗
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active Protection Policy */}
        <section className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12 text-xs">
          <div className="flex items-center justify-between py-3">
            <span className="text-[#535353] dark:text-[#BBBBBB]">Auto-lock inactivity</span>
            <span className="font-mono text-[#090909] dark:text-[#FFFFFF]">{autoLockMinutes} min</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#535353] dark:text-[#BBBBBB]">Auto-mask delay</span>
            <span className="font-mono text-[#090909] dark:text-[#FFFFFF]">{revealDurationSeconds} sec</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#535353] dark:text-[#BBBBBB]">Vault protection</span>
            <span className="text-[#090909] dark:text-[#FFFFFF]">Protected on this device</span>
          </div>
        </section>
      </div>
    </div>
  );
};
