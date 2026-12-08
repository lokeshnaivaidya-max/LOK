import React from 'react';
import { ArrowRight, Plus, ShieldCheck } from 'lucide-react';
import type { VaultItem } from '../../types/vault';
import type { VaultSecurityReport } from '../../lib/security/passwordAnalysis';
import { ServiceMonogramBadge } from '../branding/LokLogo';
import { CATEGORY_LABELS } from './VaultSidebar';

interface VaultOverviewProps {
  report: VaultSecurityReport;
  onAddNew: () => void;
  onSelectItem: (item: VaultItem) => void;
  onOpenSecurity: () => void;
}

export const VaultOverview: React.FC<VaultOverviewProps> = ({
  report,
  onAddNew,
  onSelectItem,
  onOpenSecurity,
}) => {
  if (report.totalActive === 0) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-6 py-20 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/14 bg-[#FDFCF8] dark:bg-[#191B19]">
          <ShieldCheck className="h-7 w-7 text-[#6A8E68] dark:text-[#B8C9B7]" aria-hidden="true" />
        </div>
        <h2 className="font-serif text-3xl text-[#191919] dark:text-[#F4F4F0]">
          Your vault is ready
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
          Add your first login, payment card, Wi-Fi network, or API key. Every field is encrypted
          in your browser before syncing.
        </p>
        <button
          type="button"
          onClick={onAddNew}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-5 py-2.5 text-sm font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add First Credential</span>
        </button>
      </div>
    );
  }

  const healthRatio =
    report.credentialsWithPasswords > 0
      ? Math.round((report.strongPasswordCount / report.credentialsWithPasswords) * 100)
      : 100;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl text-[#191919] dark:text-[#F4F4F0]">
            Vault Overview
          </h2>
          <p className="mt-1 text-sm text-[#777B72] dark:text-[#A4AAA1]">
            Live summary computed locally from your unlocked credentials.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-4 py-2 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Credential</span>
        </button>
      </div>

      {/* Stat row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Saved Items</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.totalActive}</div>
        </div>
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Favorites</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.favoriteCount}</div>
        </div>
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Weak</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.weakItems.length}</div>
        </div>
        <div className="rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-4">
          <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">Reused</div>
          <div className="mt-1 font-serif text-3xl tabular-nums">{report.reusedItemCount}</div>
        </div>
      </div>

      {/* Password health */}
      <div className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-medium">Password Health</h3>
            <p className="mt-0.5 text-xs text-[#777B72] dark:text-[#A4AAA1]">
              {report.strongPasswordCount} of {report.credentialsWithPasswords} secret-bearing items
              meet high-entropy thresholds.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSecurity}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#191919] dark:text-[#B8C9B7] hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>Open Security Center</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#191919]/8 dark:bg-[#F4F4F0]/10">
          <div
            className="h-full rounded-full bg-[#B8C9B7] transition-all duration-500"
            style={{ width: `${healthRatio}%` }}
          />
        </div>
      </div>

      {/* Recently modified */}
      <div className="rounded-2xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] p-5">
        <h3 className="text-sm font-medium mb-3">Recently Modified</h3>
        <div className="divide-y divide-[#191919]/8 dark:divide-[#F4F4F0]/8">
          {report.recentlyModified.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-[#191919]/4 dark:hover:bg-[#F4F4F0]/4 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ServiceMonogramBadge title={item.title} category={item.category} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{item.title}</div>
                  <div className="text-xs text-[#777B72] dark:text-[#A4AAA1] truncate">
                    {item.email || item.username || CATEGORY_LABELS[item.category]}
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] text-[#777B72] dark:text-[#A4AAA1] shrink-0 tabular-nums">
                {new Date(item.updatedAt).toLocaleDateString()}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
