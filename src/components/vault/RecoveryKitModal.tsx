import React, { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import { buildPrintableRecoveryKitHtml } from '../../lib/crypto/recoveryKey';
import { LokBrandLogo } from '../branding/LokBrandMark';

interface RecoveryKitSheetProps {
  accountName: string;
  accountEmail?: string;
  recoveryKey: string;
  fingerprint: string;
  generatedAtIso?: string;
  confirmButtonLabel: string;
  onConfirmDone: () => void;
}

export const RecoveryKitSheet: React.FC<RecoveryKitSheetProps> = ({
  accountName,
  accountEmail,
  recoveryKey,
  fingerprint,
  generatedAtIso,
  confirmButtonLabel,
  onConfirmDone,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [acknowledgedOffline, setAcknowledgedOffline] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(recoveryKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadHtml = () => {
    const html = buildPrintableRecoveryKitHtml({
      accountEmail: accountEmail || '',
      accountName,
      recoveryKey,
      fingerprint,
      generatedAtIso,
      logoSrc: `${window.location.origin}/brand/logo.png`,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lok-recovery-kit-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
  };

  const handlePrint = () => {
    const html = buildPrintableRecoveryKitHtml({
      accountEmail: accountEmail || '',
      accountName,
      recoveryKey,
      fingerprint,
      generatedAtIso,
      logoSrc: `${window.location.origin}/brand/logo.png`,
    });
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    window.setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#171D30]/12 dark:border-white/14 pb-4">
        <LokBrandLogo size="sm" />
        <span className="text-[10px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
          PERSONAL RECOVERY KIT
        </span>
      </div>

      <div className="space-y-2">
        <h2 className="font-serif text-3xl sm:text-4xl leading-tight text-[#171D30] dark:text-[#F4F4F5]">
          Save your Personal Recovery Key.
        </h2>
        <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
          Shown now; the app does not store the readable key on LOK servers or in browser storage. If you forget your vault passphrase, sign in, verify your identity and enter this key to recover your saved items.
        </p>
      </div>

      <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#121214] border border-[#171D30]/12 dark:border-white/14 p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
          <span>Personal Recovery Key</span>
          <span className="font-mono">Recovery key ID {fingerprint}</span>
        </div>
        <div
          data-testid="recovery-key-display"
          className="font-mono text-xs sm:text-sm font-semibold tracking-wider text-[#18213B] dark:text-[#F4F4F5] break-all select-all leading-relaxed"
        >
          {recoveryKey}
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-[#171D30]/10 dark:border-white/12 text-xs">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy key</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{downloaded ? 'Kit downloaded' : 'Download Recovery Kit'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 font-medium text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
        </div>
      </div>

      <div className="rounded-lg bg-[#FCE0CC]/70 dark:bg-[#231814] border border-[#E77A48]/25 dark:border-[#E77A48]/35 px-4 py-3 text-xs leading-relaxed text-[#171D30] dark:text-[#F4F4F5]">
        Save this kit outside your vault, for example as a private printout or on an encrypted USB drive. The downloaded file contains your readable key; never share or upload it. If you lose both your passphrase and your Recovery Key, LOK cannot decrypt your vault.
      </div>

      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA] cursor-pointer">
        <input
          type="checkbox"
          checked={acknowledgedOffline}
          onChange={(e) => setAcknowledgedOffline(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#304DA8]"
        />
        <span>
          I have copied, downloaded, or printed my Personal Recovery Key and stored it offline.
        </span>
      </label>

      <button
        type="button"
        disabled={!acknowledgedOffline}
        onClick={onConfirmDone}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-3 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors disabled:opacity-45 cursor-pointer"
      >
        <span>{confirmButtonLabel}</span>
      </button>
    </div>
  );
};
