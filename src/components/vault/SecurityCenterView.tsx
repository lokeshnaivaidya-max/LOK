import React from 'react';
import { ArrowUpRight, CheckCircle2, Clock, CopyCheck, KeyRound, ShieldAlert } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import type { VaultSecurityReport } from '../../lib/security/passwordAnalysis';
import { ServiceMonogramBadge } from '../branding/LokLogo';

interface SecurityCenterViewProps {
  report: VaultSecurityReport;
  autoLockMinutes: number;
  revealDurationSeconds: number;
  onInspectItem: (item: VaultItem) => void;
  onOpenSettings: () => void;
}

export const SecurityCenterView: React.FC<SecurityCenterViewProps> = ({
  report,
  autoLockMinutes,
  revealDurationSeconds,
  onInspectItem,
  onOpenSettings,
}) => {
  const strongRatio =
    report.credentialsWithPasswords > 0
      ? Math.round((report.strongPasswordCount / report.credentialsWithPasswords) * 100)
      : 100;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl text-[#191919] dark:text-[#F4F4F0]">
            Security Center
          </h2>
          <p className="mt-1 text-sm text-[#777B72] dark:text-[#A4AAA1]">
            Calculated entirely in memory from your decrypted vault. Nothing leaves this device.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 px-3 py-1.5 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
        >
          <span>Auto-lock & backup settings</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Factual Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Strong Passwords</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">
            {report.credentialsWithPasswords === 0 ? '—' : `${strongRatio}%`}
          </div>
        </div>
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Weak Passwords</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.weakItems.length}</div>
        </div>
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Reused Credentials</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.reusedItemCount}</div>
        </div>
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Older Than 180d</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.oldItems.length}</div>
        </div>
      </div>

      {/* Weak Passwords */}
      <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5">
        <div className="flex items-center gap-2 text-sm font-medium mb-3">
          <ShieldAlert className="h-4 w-4 text-[#B94A48]" aria-hidden="true" />
          <h3>Weak Passwords ({report.weakItems.length})</h3>
        </div>
        {report.weakItems.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-[#777B72] dark:text-[#A4AAA1]">
            <CheckCircle2 className="h-4 w-4 text-[#6A8E68] dark:text-[#B8C9B7]" aria-hidden="true" />
            <span>No weak passwords detected across your active vault items.</span>
          </div>
        ) : (
          <div className="divide-y divide-[#191919]/8 dark:divide-[#F4F4F0]/8">
            {report.weakItems.map(({ item, reason, entropyBits }) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ServiceMonogramBadge title={item.title} category={item.category} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.title}</div>
                    <div className="text-xs text-[#777B72] dark:text-[#A4AAA1] truncate">
                      {reason} · ~{entropyBits} bits
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectItem(item)}
                  className="shrink-0 rounded-lg border border-[#191919]/14 dark:border-[#F4F4F0]/15 px-3 py-1.5 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
                >
                  Update
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reused Passwords */}
      <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5">
        <div className="flex items-center gap-2 text-sm font-medium mb-3">
          <CopyCheck className="h-4 w-4 text-[#C49A45]" aria-hidden="true" />
          <h3>Reused Passwords ({report.reusedGroups.length} groups)</h3>
        </div>
        {report.reusedGroups.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-[#777B72] dark:text-[#A4AAA1]">
            <CheckCircle2 className="h-4 w-4 text-[#6A8E68] dark:text-[#B8C9B7]" aria-hidden="true" />
            <span>Every credential uses a unique secret.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {report.reusedGroups.map((group, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 p-3 space-y-2"
              >
                <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
                  Shared across {group.count} items
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onInspectItem(item)}
                      className="rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 px-2.5 py-1 text-xs hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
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

      {/* Aging Passwords & Vault Policy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5">
          <div className="flex items-center gap-2 text-sm font-medium mb-3">
            <Clock className="h-4 w-4 text-[#777B72] dark:text-[#A4AAA1]" aria-hidden="true" />
            <h3>Aging Credentials ({report.oldItems.length})</h3>
          </div>
          {report.oldItems.length === 0 ? (
            <p className="text-sm text-[#777B72] dark:text-[#A4AAA1]">
              All credentials have been updated within the last 180 days.
            </p>
          ) : (
            <div className="space-y-2">
              {report.oldItems.map(({ item, daysOld }) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onInspectItem(item)}
                  className="w-full flex items-center justify-between rounded-lg border border-[#191919]/8 dark:border-[#F4F4F0]/8 px-3 py-2 text-left text-xs hover:bg-[#191919]/4 dark:hover:bg-[#F4F4F0]/4 cursor-pointer"
                >
                  <span className="font-medium truncate">{item.title}</span>
                  <span className="font-mono text-[#777B72] dark:text-[#A4AAA1] tabular-nums">
                    {daysOld}d ago
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5 space-y-2.5 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <KeyRound className="h-4 w-4 text-[#6A8E68] dark:text-[#B8C9B7]" aria-hidden="true" />
            <h3>Active Vault Protection</h3>
          </div>
          <div className="flex justify-between text-xs text-[#777B72] dark:text-[#A4AAA1] pt-1">
            <span>Auto-lock timeout</span>
            <span className="font-mono text-[#191919] dark:text-[#F4F4F0]">
              {autoLockMinutes} min
            </span>
          </div>
          <div className="flex justify-between text-xs text-[#777B72] dark:text-[#A4AAA1]">
            <span>Secret auto-mask delay</span>
            <span className="font-mono text-[#191919] dark:text-[#F4F4F0]">
              {revealDurationSeconds} sec
            </span>
          </div>
          <div className="flex justify-between text-xs text-[#777B72] dark:text-[#A4AAA1]">
            <span>Cipher</span>
            <span className="font-mono text-[#191919] dark:text-[#F4F4F0]">AES-256-GCM</span>
          </div>
          <div className="flex justify-between text-xs text-[#777B72] dark:text-[#A4AAA1]">
            <span>Key derivation</span>
            <span className="font-mono text-[#191919] dark:text-[#F4F4F0]">PBKDF2-SHA256</span>
          </div>
        </section>
      </div>
    </div>
  );
};
