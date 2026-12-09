import type { BuiltInCategory, CustomCollection, VaultItem } from '../../types/vault';
import { resolveItemBrand } from '../brands/brandSearch';
import { sanitizeExternalUrl } from '../security/validation';

export type ImportSourceFormat =
  | 'google_chrome'
  | 'edge'
  | 'firefox'
  | 'bitwarden_csv'
  | 'bitwarden_json'
  | 'onepassword_csv'
  | 'generic_csv';

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMPORT_ROWS = 5_000;

const BLOCKED_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface ImportRowError {
  rowNumber: number;
  reason: string;
}

export type DuplicateStatus = 'new' | 'exact_duplicate' | 'same_account_different_password';

export interface ParsedImportEntry {
  tempId: string;
  rowNumber: number;
  item: VaultItem;
  duplicateStatus: DuplicateStatus;
  existingMatchTitle?: string;
  selected: boolean;
}

export interface ParsedImportResult {
  source: ImportSourceFormat;
  entries: ParsedImportEntry[];
  collections: CustomCollection[];
  errors: ImportRowError[];
  totalRowsScanned: number;
}

export interface ImportSourceGuide {
  id: ImportSourceFormat;
  label: string;
  fileHint: string;
  steps: string[];
}

export const IMPORT_SOURCE_GUIDES: readonly ImportSourceGuide[] = [
  {
    id: 'google_chrome',
    label: 'Google Password Manager / Chrome',
    fileHint: '.csv',
    steps: [
      'Open passwords.google.com or Chrome Settings → Autofill and passwords → Google Password Manager.',
      'Select Settings → Export passwords and save the CSV file to your device.',
      'Import the file below, then securely delete the unencrypted CSV export from your device.',
    ],
  },
  {
    id: 'edge',
    label: 'Microsoft Edge',
    fileHint: '.csv',
    steps: [
      'Open edge://wallet/passwords → Settings → Export passwords.',
      'Save the unencrypted CSV file temporarily to your device.',
      'Import it here, then delete the exported CSV immediately.',
    ],
  },
  {
    id: 'firefox',
    label: 'Mozilla Firefox',
    fileHint: '.csv',
    steps: [
      'Open about:logins → Menu (•••) → Export Logins.',
      'Confirm export and save the CSV file locally.',
      'Import it here, then remove the plaintext CSV file.',
    ],
  },
  {
    id: 'bitwarden_csv',
    label: 'Bitwarden (CSV)',
    fileHint: '.csv',
    steps: [
      'In Bitwarden Web Vault or Desktop, open Tools → Export Vault.',
      'Choose File Format: .csv and enter your Bitwarden master password.',
      'Import locally here and delete the plaintext CSV afterwards.',
    ],
  },
  {
    id: 'bitwarden_json',
    label: 'Bitwarden (Unencrypted JSON)',
    fileHint: '.json',
    steps: [
      'In Bitwarden Tools → Export Vault, choose .json (unencrypted). Note: encrypted Bitwarden JSON exports must be exported as unencrypted JSON or CSV before local import.',
      'Select the downloaded JSON file below—parsing and AES-256-GCM encryption occur strictly inside your browser.',
    ],
  },
  {
    id: 'onepassword_csv',
    label: '1Password (CSV)',
    fileHint: '.csv',
    steps: [
      'In 1Password Desktop, choose File → Export → All Items → CSV (.csv).',
      'Select the exported CSV file below to preview and select items to import.',
    ],
  },
  {
    id: 'generic_csv',
    label: 'Generic CSV (name, url, username, password, notes)',
    fileHint: '.csv',
    steps: [
      'Prepare a UTF-8 CSV header containing columns such as title/name, url/website, username/email, password, notes.',
      'Preview detected items and duplicates before encrypting into your LOK vault.',
    ],
  },
];

/**
 * RFC 4180 compliant CSV parser handling quoted commas, escaped quotes (""),
 * embedded newlines inside quoted fields, CRLF/LF, and UTF-8 BOM.
 */
export function parseRfc4180Csv(rawText: string): string[][] {
  const input = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!input.trim()) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function normalizeHost(rawUrl: string): string {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function inferTitle(rawTitle: string, websiteUrl: string, username: string): string {
  const trimmed = rawTitle.trim();
  if (trimmed) return trimmed.slice(0, 140);
  const host = normalizeHost(websiteUrl);
  if (host) return host.slice(0, 140);
  if (username.trim()) return username.trim().slice(0, 140);
  return 'Imported credential';
}

function inferCategory(brandCategory: BuiltInCategory | undefined, type: VaultItem['type']): BuiltInCategory {
  if (brandCategory) return brandCategory;
  if (type === 'note') return 'notes';
  if (type === 'developer') return 'developer';
  if (type === 'card') return 'cards';
  if (type === 'wifi') return 'wifi';
  return 'email';
}

function buildDuplicateKey(item: Pick<VaultItem, 'websiteUrl' | 'title' | 'username' | 'email'>): string {
  const host = normalizeHost(item.websiteUrl);
  const titleKey = (host || item.title).trim().toLowerCase();
  const accountKey = (item.username || item.email).trim().toLowerCase();
  return `${titleKey}::${accountKey}`;
}

export function detectImportDuplicates(
  candidateItems: VaultItem[],
  existingVaultItems: VaultItem[]
): Map<number, { status: DuplicateStatus; matchTitle?: string }> {
  const activeExisting = existingVaultItems.filter((i) => !i.trashedAt);
  const existingBuckets = new Map<string, VaultItem[]>();

  for (const item of activeExisting) {
    const key = buildDuplicateKey(item);
    const list = existingBuckets.get(key) ?? [];
    list.push(item);
    existingBuckets.set(key, list);
  }

  const seenInImport = new Map<string, VaultItem[]>();
  const results = new Map<number, { status: DuplicateStatus; matchTitle?: string }>();

  candidateItems.forEach((candidate, idx) => {
    const key = buildDuplicateKey(candidate);
    const matches = [...(existingBuckets.get(key) ?? []), ...(seenInImport.get(key) ?? [])];
    const secret = candidate.password || candidate.notes;

    const exact = matches.find(
      (m) => (m.password || m.notes) === secret
    );
    if (exact) {
      results.set(idx, { status: 'exact_duplicate', matchTitle: exact.title });
    } else if (matches.length > 0 && (candidate.username || candidate.email)) {
      results.set(idx, {
        status: 'same_account_different_password',
        matchTitle: matches[0].title,
      });
    } else {
      results.set(idx, { status: 'new' });
    }

    const importList = seenInImport.get(key) ?? [];
    importList.push(candidate);
    seenInImport.set(key, importList);
  });

  return results;
}

function normalizeHeader(header: string): string {
  const normalized = header.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  if (BLOCKED_OBJECT_KEYS.has(normalized)) return '';
  return normalized;
}

function pickCol(rowMap: Record<string, string>, candidates: string[]): string {
  for (const key of candidates) {
    const val = rowMap[key];
    if (typeof val === 'string' && val.trim() !== '') {
      return val.trim();
    }
  }
  return '';
}

export function parseImportPayload(opts: {
  source: ImportSourceFormat;
  content: string;
  fileSizeBytes?: number;
  existingItems: VaultItem[];
}): ParsedImportResult {
  if (typeof opts.fileSizeBytes === 'number' && opts.fileSizeBytes > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Import file exceeds the 10 MB safety limit.');
  }
  if (new Blob([opts.content]).size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Import content exceeds the 10 MB safety limit.');
  }

  const now = new Date().toISOString();
  const rawItems: Array<{ rowNumber: number; item: VaultItem }> = [];
  const errors: ImportRowError[] = [];
  const importedCollections: CustomCollection[] = [];
  let totalRowsScanned = 0;

  if (opts.source === 'bitwarden_json') {
    let parsed: {
      encrypted?: boolean;
      folders?: Array<{ id?: string; name?: string }>;
      items?: Array<{
        type?: number;
        name?: string;
        notes?: string;
        folderId?: string | null;
        login?: {
          username?: string;
          password?: string;
          uris?: Array<{ uri?: string }>;
        };
      }>;
    };

    try {
      parsed = JSON.parse(opts.content);
    } catch {
      throw new Error('Selected file is not valid JSON.');
    }

    if (parsed?.encrypted === true) {
      throw new Error(
        'Encrypted Bitwarden JSON cannot be read directly. Export as unencrypted JSON or CSV in Bitwarden before importing locally.'
      );
    }

    const bwItems = Array.isArray(parsed?.items) ? parsed.items : [];
    const folderIdMap = new Map<string, string>();

    if (Array.isArray(parsed?.folders)) {
      for (const folder of parsed.folders) {
        if (folder?.id && folder?.name?.trim()) {
          const newColId = globalThis.crypto.randomUUID();
          folderIdMap.set(folder.id, newColId);
          importedCollections.push({
            id: newColId,
            name: folder.name.trim().slice(0, 60),
            accent: 'sage',
            createdAt: now,
            updatedAt: now,
            revision: 1,
          });
        }
      }
    }

    totalRowsScanned = bwItems.length;
    if (totalRowsScanned > MAX_IMPORT_ROWS) {
      throw new Error(`Import exceeds the maximum safety limit of ${MAX_IMPORT_ROWS} items per batch.`);
    }
    bwItems.forEach((entry, idx) => {
      const rowNumber = idx + 1;
      const isNote = entry.type === 2;
      const uri = entry.login?.uris?.[0]?.uri?.trim() || '';
      const safeUrl = uri ? sanitizeExternalUrl(uri) || '' : '';
      const rawUsername = entry.login?.username?.trim() || '';
      const password = entry.login?.password || '';
      const notes = entry.notes?.trim() || '';

      if (!entry.name?.trim() && !uri && !rawUsername && !notes) {
        errors.push({ rowNumber, reason: 'Empty Bitwarden entry skipped.' });
        return;
      }

      if (!isNote && !password && !notes) {
        errors.push({ rowNumber, reason: 'Entry missing both password and notes.' });
        return;
      }

      const title = inferTitle(entry.name || '', safeUrl, rawUsername);
      const brand = resolveItemBrand(undefined, title, safeUrl);
      const isEmail = rawUsername.includes('@');

      rawItems.push({
        rowNumber,
        item: {
          id: globalThis.crypto.randomUUID(),
          type: isNote ? 'note' : 'login',
          category: inferCategory(brand?.vaultCategory, isNote ? 'note' : 'login'),
          collectionId: entry.folderId ? folderIdMap.get(entry.folderId) ?? null : null,
          brandId: brand?.id,
          title,
          accountName: '',
          username: isEmail ? '' : rawUsername,
          email: isEmail ? rawUsername : '',
          password,
          websiteUrl: safeUrl || (brand?.primaryDomain ?? ''),
          notes,
          tags: ['imported'],
          customFields: [],
          favorite: false,
          trashedAt: null,
          createdAt: now,
          updatedAt: now,
          passwordUpdatedAt: now,
          revision: 1,
        },
      });
    });
  } else {
    const table = parseRfc4180Csv(opts.content);
    if (table.length < 2) {
      throw new Error('CSV file must include a header row and at least one credential row.');
    }

    const headers = table[0].map(normalizeHeader);
    const dataRows = table.slice(1);
    totalRowsScanned = dataRows.length;
    if (totalRowsScanned > MAX_IMPORT_ROWS) {
      throw new Error(`Import exceeds the maximum safety limit of ${MAX_IMPORT_ROWS} rows per batch.`);
    }

    const folderMap = new Map<string, string>();

    dataRows.forEach((cells, idx) => {
      const rowNumber = idx + 2;
      const map: Record<string, string> = Object.create(null);
      headers.forEach((h, cIdx) => {
        if (h && !BLOCKED_OBJECT_KEYS.has(h)) {
          map[h] = cells[cIdx] ?? '';
        }
      });

      const rawType = pickCol(map, ['type']).toLowerCase();
      const rawTitle = pickCol(map, ['name', 'title', 'account', 'service']);
      const rawUrl = pickCol(map, ['url', 'website', 'origin', 'login_uri', 'uri']);
      const safeUrl = rawUrl ? sanitizeExternalUrl(rawUrl) || '' : '';
      const rawUser = pickCol(map, ['username', 'login_username', 'user', 'email']);
      const rawPassword = map['password'] ?? map['login_password'] ?? '';
      const rawNotes = pickCol(map, ['note', 'notes', 'extra', 'comment']);
      const rawFolder = pickCol(map, ['folder', 'grouping', 'category']);

      if (rawType === 'note' && !rawNotes && !rawTitle) {
        errors.push({ rowNumber, reason: 'Malformed note row missing title and content.' });
        return;
      }

      if (!rawTitle && !rawUrl && !rawUser && !rawPassword && !rawNotes) {
        errors.push({ rowNumber, reason: 'Blank row skipped.' });
        return;
      }

      if (!rawPassword && !rawNotes && !rawUser) {
        errors.push({ rowNumber, reason: 'Row missing password, username, and notes.' });
        return;
      }

      let collectionId: string | null = null;
      if (rawFolder && opts.source !== 'google_chrome' && opts.source !== 'firefox') {
        const key = rawFolder.toLowerCase();
        if (!folderMap.has(key)) {
          const id = globalThis.crypto.randomUUID();
          folderMap.set(key, id);
          importedCollections.push({
            id,
            name: rawFolder.slice(0, 60),
            accent: 'sage',
            createdAt: now,
            updatedAt: now,
            revision: 1,
          });
        }
        collectionId = folderMap.get(key) ?? null;
      }

      const title = inferTitle(rawTitle, safeUrl, rawUser);
      const brand = resolveItemBrand(undefined, title, safeUrl);
      const itemType: VaultItem['type'] = rawType === 'note' ? 'note' : 'login';
      const isEmail = rawUser.includes('@');

      rawItems.push({
        rowNumber,
        item: {
          id: globalThis.crypto.randomUUID(),
          type: itemType,
          category: inferCategory(brand?.vaultCategory, itemType),
          collectionId,
          brandId: brand?.id,
          title,
          accountName: '',
          username: isEmail ? '' : rawUser,
          email: isEmail ? rawUser : '',
          password: rawPassword,
          websiteUrl: safeUrl || (brand?.primaryDomain ?? ''),
          notes: rawNotes,
          tags: ['imported'],
          customFields: [],
          favorite: false,
          trashedAt: null,
          createdAt: now,
          updatedAt: now,
          passwordUpdatedAt: now,
          revision: 1,
        },
      });
    });
  }

  const dupResults = detectImportDuplicates(
    rawItems.map((r) => r.item),
    opts.existingItems
  );

  const entries: ParsedImportEntry[] = rawItems.map((row, idx) => {
    const dup = dupResults.get(idx) ?? { status: 'new' as DuplicateStatus };
    return {
      tempId: row.item.id,
      rowNumber: row.rowNumber,
      item: row.item,
      duplicateStatus: dup.status,
      existingMatchTitle: dup.matchTitle,
      selected: dup.status !== 'exact_duplicate',
    };
  });

  return {
    source: opts.source,
    entries,
    collections: importedCollections,
    errors,
    totalRowsScanned,
  };
}
