export interface BreachCheckResult {
  breached: boolean;
  count: number;
  prefix: string;
}

export interface VaultBreachScanItem {
  itemId: string;
  title: string;
  count: number;
}

export interface VaultBreachScanSummary {
  checkedAt: string;
  uniqueSecretsChecked: number;
  compromisedItems: VaultBreachScanItem[];
}

export async function sha1HexUpper(password: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Web Crypto SHA-1 is unavailable in this environment.');
  }
  const encoded = new TextEncoder().encode(password);
  const digest = await cryptoObj.subtle.digest('SHA-1', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
}

export function parseHibpRangeResponse(bodyText: string): Map<string, number> {
  const result = new Map<string, number>();
  const lines = bodyText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const suffix = trimmed.slice(0, colonIdx).trim().toUpperCase();
    const count = Number.parseInt(trimmed.slice(colonIdx + 1).trim(), 10);
    // HIBP Add-Padding returns count=0 for synthetic decoy suffixes; ignore zero counts.
    if (suffix && Number.isFinite(count) && count > 0) {
      result.set(suffix, count);
    }
  }
  return result;
}

export async function checkPasswordPwnedRange(
  password: string,
  opts?: {
    signal?: AbortSignal;
    prefixCache?: Map<string, string>;
    fetchImpl?: typeof fetch;
  }
): Promise<BreachCheckResult> {
  if (!password) {
    return { breached: false, count: 0, prefix: '' };
  }

  const fullHash = await sha1HexUpper(password);
  const prefix = fullHash.slice(0, 5);
  const suffix = fullHash.slice(5);

  let rangeBody = opts?.prefixCache?.get(prefix);
  if (rangeBody === undefined) {
    const fetchFn = opts?.fetchImpl ?? globalThis.fetch;
    if (!fetchFn) {
      throw new Error('Fetch API is unavailable for breach checks.');
    }

    const response = await fetchFn(`https://api.pwnedpasswords.com/range/${prefix}`, {
      method: 'GET',
      headers: {
        'Add-Padding': 'true',
      },
      signal: opts?.signal,
    });

    if (!response.ok) {
      throw new Error(`HIBP range service returned HTTP ${response.status}.`);
    }

    rangeBody = await response.text();
    opts?.prefixCache?.set(prefix, rangeBody);
  }

  const parsedMap = parseHibpRangeResponse(rangeBody);
  const count = parsedMap.get(suffix.toUpperCase()) ?? 0;
  return {
    breached: count > 0,
    count,
    prefix,
  };
}

export async function scanVaultPasswordsForBreaches(opts: {
  entries: Array<{ itemId: string; title: string; password: string }>;
  prefixCache?: Map<string, string>;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}): Promise<VaultBreachScanSummary> {
  const nonEmpty = opts.entries.filter((e) => Boolean(e.password));
  const uniqueSecrets = Array.from(new Set(nonEmpty.map((e) => e.password)));
  const countBySecret = new Map<string, number>();

  for (let i = 0; i < uniqueSecrets.length; i += 1) {
    if (opts.signal?.aborted) {
      throw new DOMException('Breach check cancelled by user.', 'AbortError');
    }
    const secret = uniqueSecrets[i];
    const result = await checkPasswordPwnedRange(secret, {
      signal: opts.signal,
      prefixCache: opts.prefixCache,
      fetchImpl: opts.fetchImpl,
    });
    countBySecret.set(secret, result.count);
    opts.onProgress?.(i + 1, uniqueSecrets.length);
  }

  const compromisedItems: VaultBreachScanItem[] = [];
  for (const entry of nonEmpty) {
    const count = countBySecret.get(entry.password) ?? 0;
    if (count > 0) {
      compromisedItems.push({
        itemId: entry.itemId,
        title: entry.title,
        count,
      });
    }
  }

  return {
    checkedAt: new Date().toISOString(),
    uniqueSecretsChecked: uniqueSecrets.length,
    compromisedItems: compromisedItems.sort((a, b) => b.count - a.count),
  };
}
