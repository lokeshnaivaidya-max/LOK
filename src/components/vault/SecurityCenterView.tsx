import React from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import type { VaultSecurityReport } from '../../lib/security/passwordAnalysis';
import { ServiceIcon } from '../branding/LokLogo';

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
    <div className="h-full overflow-y-auto bg-[#FFFFFF] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
              SECURITY
            </p>
            <h1 className="font-serif text-4xl sm:text-[2.7rem] leading-tight text-[#171D30]">
              Vault health.
            </h1>
            <p className="text-xs text-[#5E657A]">
              Analyzed locally in browser memory from your decrypted items.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
          >
            <span>Security settings</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Hairline summary row (Zero cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-t border-b border-[#171D30]/10 py-5">
          <div>
            <div className="text-[11px] text-[#5E657A]">Strong secrets</div>
            <div className="mt-1 font-serif text-3xl text-[#171D30] tabular-nums">
              {report.credentialsWithPasswords === 0 ? '—' : `${strongRatio}%`}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A]">Weak</div>
            <div className="mt-1 font-serif text-3xl text-[#E77A48] tabular-nums">
              {report.weakItems.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A]">Reused</div>
            <div className="mt-1 font-serif text-3xl text-[#171D30] tabular-nums">
              {report.reusedItemCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#5E657A]">Older than 180d</div>
            <div className="mt-1 font-serif text-3xl text-[#171D30] tabular-nums">
              {report.oldItems.length}
            </div>
          </div>
        </div>

        {/* Weak Passwords */}
        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#5E657A]">
            Weak passwords ({report.weakItems.length})
          </h2>
          {report.weakItems.length === 0 ? (
            <div className="flex items-center gap-2 border-b border-[#171D30]/10 pb-4 text-xs text-[#5E657A]">
              <CheckCircle2 className="h-4 w-4 text-[#304DA8]" aria-hidden="true" />
              <span>No weak passwords found across your active items.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#171D30]/10 border-t border-b border-[#171D30]/10">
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
                      <div className="text-sm font-medium text-[#171D30] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#5E657A] truncate">
                        {reason} · ~{entropyBits} bits
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="text-xs font-medium text-[#304DA8] hover:underline shrink-0 cursor-pointer"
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
          <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-[#5E657A]">
            Reused secrets ({report.reusedGroups.length} groups)
          </h2>
          {report.reusedGroups.length === 0 ? (
            <div className="flex items-center gap-2 border-b border-[#171D30]/10 pb-4 text-xs text-[#5E657A]">
              <CheckCircle2 className="h-4 w-4 text-[#304DA8]" aria-hidden="true" />
              <span>Every entry uses a unique secret.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#171D30]/10 border-t border-b border-[#171D30]/10">
              {report.reusedGroups.map((group, idx) => (
                <div key={idx} className="py-3 space-y-2">
                  <div className="text-xs text-[#5E657A]">Shared across {group.count} entries</div>
                  <div className="flex flex-wrap gap-3">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectItem(item)}
                        className="text-xs font-medium text-[#304DA8] hover:underline cursor-pointer"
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

        {/* Active Protection Policy */}
        <section className="divide-y divide-[#171D30]/10 border-t border-b border-[#171D30]/10 text-xs">
          <div className="flex items-center justify-between py-3">
            <span className="text-[#5E657A]">Auto-lock inactivity</span>
            <span className="font-mono text-[#171D30]">{autoLockMinutes} min</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#5E657A]">Auto-mask delay</span>
            <span className="font-mono text-[#171D30]">{revealDurationSeconds} sec</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#5E657A]">Local encryption</span>
            <span className="font-mono text-[#171D30]">AES-256-GCM · PBKDF2-SHA256</span>
          </div>
        </section>
      </div>
    </div>
  );
};
