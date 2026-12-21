import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, FileUp, Loader2, ShieldAlert } from 'lucide-react';
import type { CustomCollection, VaultItem } from '../../types/vault';
import {
  IMPORT_SOURCE_GUIDES,
  MAX_IMPORT_FILE_BYTES,
  parseImportPayload,
  type ImportRowError,
  type ImportSourceFormat,
  type ParsedImportEntry,
} from '../../lib/vault/passwordImport';
import { ServiceIcon } from '../branding/LokLogo';

interface PasswordImportViewProps {
  existingItems: VaultItem[];
  onCancel: () => void;
  onConfirmImport: (
    selectedItems: VaultItem[],
    collections: CustomCollection[]
  ) => Promise<void>;
}

export const PasswordImportView: React.FC<PasswordImportViewProps> = ({
  existingItems,
  onCancel,
  onConfirmImport,
}) => {
  const [source, setSource] = useState<ImportSourceFormat>('google_chrome');
  const [entries, setEntries] = useState<ParsedImportEntry[]>([]);
  const [collections, setCollections] = useState<CustomCollection[]>([]);
  const [errors, setErrors] = useState<ImportRowError[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    imported: number;
    skipped: number;
    errors: number;
  } | null>(null);

  const activeGuide = useMemo(
    () => IMPORT_SOURCE_GUIDES.find((g) => g.id === source) ?? IMPORT_SOURCE_GUIDES[0],
    [source]
  );

  const selectedCount = useMemo(
    () => entries.filter((e) => e.selected).length,
    [entries]
  );

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setParseError(null);
    setImportSummary(null);
    if (!file) return;

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setParseError('Selected file exceeds 10 MB safety limit.');
      return;
    }

    try {
      const content = await file.text();
      const parsed = parseImportPayload({
        source,
        content,
        fileSizeBytes: file.size,
        existingItems,
      });
      setEntries(parsed.entries);
      setCollections(parsed.collections);
      setErrors(parsed.errors);
    } catch (err) {
      setEntries([]);
      setCollections([]);
      setErrors([]);
      setParseError(err instanceof Error ? err.message : 'Unable to parse import file.');
    }
  };

  const handleImportSelected = async () => {
    const chosen = entries.filter((e) => e.selected).map((e) => e.item);
    if (chosen.length === 0) return;

    setImporting(true);
    setParseError(null);
    try {
      const usedColIds = new Set(chosen.map((i) => i.collectionId).filter(Boolean));
      const usedCols = collections.filter((c) => usedColIds.has(c.id));
      await onConfirmImport(chosen, usedCols);
      setImportSummary({
        imported: chosen.length,
        skipped: entries.length - chosen.length,
        errors: errors.length,
      });
      setEntries([]);
      setCollections([]);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to encrypt and sync imported entries.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FFFFFF] dark:bg-[#121212] px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-2xl space-y-7">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Settings</span>
        </button>

        <div className="space-y-2">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
            LOCAL IMPORT
          </p>
          <h1 className="font-serif text-4xl sm:text-[2.6rem] leading-tight text-[#090909] dark:text-[#FFFFFF]">
            Import passwords locally.
          </h1>
          <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
            Files are parsed strictly on your device, matched against offline service icons,
            encrypted before upload, and never overwrite existing vault items.
          </p>
        </div>

        {/* Step 1: Choose Source */}
        <div className="border-t border-b border-[#090909]/12 dark:border-white/14 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label
                htmlFor="import-source-select"
                className="block text-[11px] font-medium text-[#333333] dark:text-[#DDDDDD]"
              >
                Export source
              </label>
              <select
                id="import-source-select"
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as ImportSourceFormat);
                  setEntries([]);
                  setErrors([]);
                  setParseError(null);
                  setImportSummary(null);
                }}
                className="mt-1.5 w-full bg-transparent border-b border-[#090909]/20 dark:border-white/20 pb-2 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] focus:border-[#333333] dark:focus:border-[#DDDDDD] focus:outline-none cursor-pointer"
              >
                {IMPORT_SOURCE_GUIDES.map((g) => (
                  <option key={g.id} value={g.id} className="bg-white dark:bg-[#121212] text-[#090909] dark:text-[#FFFFFF]">
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="import-file-input"
                className="flex items-center justify-center gap-2 rounded-lg border border-[#090909]/20 dark:border-white/20 px-4 py-2 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-white/8 cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                <span>Select {activeGuide.fileHint} file</span>
              </label>
              <input
                id="import-file-input"
                type="file"
                accept={activeGuide.fileHint === '.json' ? '.json,application/json' : '.csv,text/csv'}
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>
          </div>

          <ol className="list-decimal pl-4 space-y-1 text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
            {activeGuide.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>

        {parseError && (
          <div
            role="alert"
            className="border-l-2 border-[#B94A48] dark:border-[#F87171] pl-3 py-1 text-xs text-[#B94A48] dark:text-[#F87171]"
          >
            {parseError}
          </div>
        )}

        {importSummary && (
          <div className="space-y-3 rounded-lg bg-[#EAEAEA]/60 dark:bg-[#202020] p-4 text-xs text-[#090909] dark:text-[#FFFFFF]">
            <div className="flex items-center gap-2 font-medium text-[#333333] dark:text-[#DDDDDD]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                Imported and encrypted {importSummary.imported} credential(s). Skipped{' '}
                {importSummary.skipped}.
                {importSummary.errors > 0 ? ` ${importSummary.errors} malformed row(s) ignored.` : ''}
              </span>
            </div>
            <p className="text-[#090909]/80 dark:text-[#D4D4D4]">
              Security reminder: permanently delete the unencrypted export file from your Downloads
              folder or trash right away.
            </p>
          </div>
        )}

        {/* Preview & Selection Table */}
        {entries.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#535353] dark:text-[#BBBBBB]">
                Found <strong className="text-[#090909] dark:text-[#FFFFFF]">{entries.length}</strong> entries ·{' '}
                <strong className="text-[#333333] dark:text-[#DDDDDD]">{selectedCount}</strong> selected
              </div>
              <div className="flex items-center gap-4 text-xs font-medium text-[#333333] dark:text-[#DDDDDD]">
                <button
                  type="button"
                  onClick={() =>
                    setEntries((prev) => prev.map((e) => ({ ...e, selected: true })))
                  }
                  className="hover:underline cursor-pointer"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEntries((prev) =>
                      prev.map((e) => ({
                        ...e,
                        selected: e.duplicateStatus !== 'exact_duplicate',
                      }))
                    )
                  }
                  className="hover:underline cursor-pointer"
                >
                  Skip exact duplicates
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEntries((prev) => prev.map((e) => ({ ...e, selected: false })))
                  }
                  className="text-[#535353] dark:text-[#BBBBBB] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/12 dark:border-white/14 max-h-96 overflow-y-auto">
              {entries.map((entry) => (
                <label
                  key={entry.tempId}
                  className="flex items-center justify-between gap-3 py-3 px-1 cursor-pointer hover:bg-[#FFFFFF] dark:hover:bg-white/8"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={entry.selected}
                      onChange={(e) =>
                        setEntries((prev) =>
                          prev.map((row) =>
                            row.tempId === entry.tempId
                              ? { ...row, selected: e.target.checked }
                              : row
                          )
                        )
                      }
                      className="h-4 w-4 accent-[#333333] dark:accent-[#FFFFFF] shrink-0"
                    />
                    <ServiceIcon
                      title={entry.item.title}
                      category={entry.item.category}
                      brandId={entry.item.brandId}
                      websiteUrl={entry.item.websiteUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF] truncate">
                        {entry.item.title}
                      </div>
                      <div className="text-xs font-mono text-[#535353] dark:text-[#BBBBBB] truncate">
                        {entry.item.email || entry.item.username || entry.item.websiteUrl || 'No account name'}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right text-[11px]">
                    {entry.duplicateStatus === 'exact_duplicate' ? (
                      <span className="text-[#535353] dark:text-[#BBBBBB]">Exact duplicate</span>
                    ) : entry.duplicateStatus === 'same_account_different_password' ? (
                      <span className="font-medium text-[#909090]">
                        Differs from "{entry.existingMatchTitle}"
                      </span>
                    ) : (
                      <span className="text-[#333333] dark:text-[#DDDDDD]">New</span>
                    )}
                  </div>
                </label>
              ))}
            </div>

            {errors.length > 0 && (
              <div className="flex items-start gap-2 text-xs text-[#909090]">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Ignored {errors.length} incomplete row(s) (first issue: row {errors[0].rowNumber}:{' '}
                  {errors[0].reason}).
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 pt-2">
              <p className="text-[11px] text-[#535353] dark:text-[#BBBBBB]">
                Remember to delete your plaintext export file after importing.
              </p>
              <button
                type="button"
                disabled={importing || selectedCount === 0}
                onClick={handleImportSelected}
                className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] disabled:opacity-50 cursor-pointer shrink-0"
              >
                {importing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Encrypting &amp; syncing...</span>
                  </>
                ) : (
                  <span>Encrypt &amp; import ({selectedCount})</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
