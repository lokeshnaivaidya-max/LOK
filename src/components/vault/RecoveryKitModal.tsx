import React, { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import { buildPrintableRecoveryKitHtml, buildRecoveryKitText } from '../../lib/crypto/recoveryKey';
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

  const handleDownloadKit = () => {
    const kit = buildRecoveryKitText({ accountEmail, recoveryKey, fingerprint });
    const blob = new Blob([kit], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lok-recovery-kit-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloaded(true);
  };

  const handlePrint = () => {
    const html = buildPrintableRecoveryKitHtml({
      accountEmail: accountEmail || '',
      accountName,
      recoveryKey,
      fingerprint,
      generatedAtIso,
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
      <div className="flex items-center justify-between border-b border-[#090909]/12 dark:border-white/14 pb-4">
        <LokBrandLogo size="sm" />
        <span className="text-[10px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
          PERSONAL RECOVERY KIT
        </span>
      </div>

      <div className="space-y-2">
        <h2 className="font-serif text-3xl sm:text-4xl leading-tight text-[#090909] dark:text-[#FFFFFF]">
          Save your Personal Recovery Key.
        </h2>
        <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
          You do not need to memorize this key. Download your Recovery Kit once and keep it somewhere safe outside LOK. If you forget your vault passphrase, upload that file after verifying your email. Your key stays on your device.
        </p>
      </div>

      <div className="rounded-xl bg-[#FFFFFF] dark:bg-[#121212] border border-[#090909]/12 dark:border-white/14 p-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] text-[#535353] dark:text-[#BBBBBB]">
          <span>Personal Recovery Key</span>
          <span className="font-mono">Recovery key ID {fingerprint}</span>
        </div>
        <div
          data-testid="recovery-key-display"
          className="font-mono text-xs sm:text-sm font-semibold tracking-wider text-[#090909] dark:text-[#FFFFFF] break-all select-all leading-relaxed"
        >
          {recoveryKey}
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-[#090909]/10 dark:border-white/12 text-xs">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 font-medium text-[#333333] dark:text-[#DDDDDD] hover:underline cursor-pointer"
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
            onClick={handleDownloadKit}
            className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-white text-white dark:text-black px-4 py-2.5 font-medium cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{downloaded ? 'Download again' : 'Download Recovery Kit'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 font-medium text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
        </div>
      </div>

      <div className="rounded-lg bg-[#EAEAEA]/70 dark:bg-[#202020] border border-[#909090]/25 dark:border-[#909090]/35 px-4 py-3 text-xs leading-relaxed text-[#090909] dark:text-[#FFFFFF]">
        Save this kit outside your vault, for example as a private printout or on an encrypted USB drive. The downloaded file contains your readable key; never share or upload it. If you lose both your passphrase and your Recovery Key, LOK cannot decrypt your vault.
      </div>

      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB] cursor-pointer">
        <input
          type="checkbox"
          checked={acknowledgedOffline}
          onChange={(e) => setAcknowledgedOffline(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#333333] dark:accent-[#FFFFFF]"
        />
        <span>
          I have saved my Recovery Kit or printed the key and stored it somewhere safe outside LOK.
        </span>
      </label>

      <button
        type="button"
        disabled={!acknowledgedOffline}
        onClick={onConfirmDone}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-3 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors disabled:opacity-45 cursor-pointer"
      >
        <span>{confirmButtonLabel}</span>
      </button>
    </div>
  );
};
