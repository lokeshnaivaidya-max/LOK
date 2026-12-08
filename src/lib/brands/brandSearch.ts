import { BRAND_CATALOG, getBrandById } from './brandCatalog';
import type { BrandEntry, BrandMatchResult } from './brandTypes';

function normalizeText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/\s+/g, ' ');
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

function scoreCandidate(query: string, brand: BrandEntry): BrandMatchResult | null {
  const nameLower = brand.displayName.toLowerCase();
  const compactQuery = query.replace(/[^a-z0-9]/g, '');
  const compactName = nameLower.replace(/[^a-z0-9]/g, '');

  if (nameLower === query || compactName === compactQuery) {
    return { brand, score: 120, matchType: 'exact_name', matchedToken: brand.displayName };
  }

  for (const alias of brand.aliases) {
    const aliasLower = alias.toLowerCase();
    const compactAlias = aliasLower.replace(/[^a-z0-9]/g, '');
    if (aliasLower === query || compactAlias === compactQuery) {
      return { brand, score: 112, matchType: 'exact_alias', matchedToken: alias };
    }
  }

  for (const domain of brand.verifiedDomains) {
    const dLower = domain.toLowerCase();
    const hostRoot = dLower.split('.')[0];
    if (dLower === query || dLower.endsWith(`.${query}`) || hostRoot === query) {
      return { brand, score: 108, matchType: 'domain', matchedToken: domain };
    }
  }

  // Prefix matches (high priority for interactive autocomplete)
  if (nameLower.startsWith(query)) {
    return { brand, score: 92, matchType: 'prefix', matchedToken: brand.displayName };
  }
  for (const alias of brand.aliases) {
    if (alias.toLowerCase().startsWith(query)) {
      return { brand, score: 86, matchType: 'prefix', matchedToken: alias };
    }
  }
  for (const domain of brand.verifiedDomains) {
    if (domain.toLowerCase().includes(query)) {
      return { brand, score: 78, matchType: 'domain', matchedToken: domain };
    }
  }

  // Substring containment
  if (nameLower.includes(query)) {
    return { brand, score: 72, matchType: 'contains', matchedToken: brand.displayName };
  }
  for (const alias of brand.aliases) {
    if (alias.toLowerCase().includes(query)) {
      return { brand, score: 68, matchType: 'contains', matchedToken: alias };
    }
  }

  // Fuzzy typo tolerance (only for queries >= 4 chars so short abbreviations stay clean)
  if (compactQuery.length >= 4) {
    const maxAllowed = compactQuery.length >= 7 ? 2 : 1;
    const candidates = [brand.displayName, ...brand.aliases];
    let bestDist = 99;
    let bestTok = '';
    for (const cand of candidates) {
      const compactCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!compactCand) continue;
      const dist = damerauLevenshtein(compactQuery, compactCand);
      if (dist <= maxAllowed && dist < bestDist) {
        bestDist = dist;
        bestTok = cand;
      }
    }
    if (bestDist <= maxAllowed) {
      return {
        brand,
        score: bestDist === 1 ? 58 : 48,
        matchType: 'fuzzy',
        matchedToken: bestTok,
      };
    }
  }

  return null;
}

/**
 * Pure local browser-side search over the curated brand catalog.
 * Returns ranked matches without contacting any third-party endpoint.
 */
export function searchBrands(rawQuery: string, limit = 8): BrandMatchResult[] {
  const query = normalizeText(rawQuery);
  if (!query) {
    return [];
  }

  const matches: BrandMatchResult[] = [];
  for (const brand of BRAND_CATALOG) {
    const m = scoreCandidate(query, brand);
    if (m) matches.push(m);
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.brand.displayName.localeCompare(b.brand.displayName);
  });

  return matches.slice(0, limit);
}

/**
 * Detects whether a search query matches multiple sibling or ambiguous services
 * (e.g. "sbi" -> SBI / YONO SBI; "google" -> Google / Gmail / Google Pay; "amazon" -> Amazon / Amazon India / AWS)
 * so the UI always invites explicit disambiguation instead of silent guesswork.
 */
export function isAmbiguousQuery(rawQuery: string, results: BrandMatchResult[]): boolean {
  const query = normalizeText(rawQuery);
  if (!query || results.length < 2) return false;
  const relatedAmbiguousCount = results.filter(
    (r) => r.brand.ambiguousKeys?.includes(query) || r.score >= 70
  ).length;
  return relatedAmbiguousCount >= 2;
}

/**
 * Resolves a stored brandId or performs conservative unambiguous resolution
 * for legacy items created before brandId existed. Never guesses on ambiguous names.
 */
export function resolveItemBrand(
  brandId: string | undefined,
  title: string,
  websiteUrl?: string
): BrandEntry | null {
  if (brandId) {
    return getBrandById(brandId);
  }

  // Exact domain host match is unambiguous (e.g. yonosbi.sbi vs onlinesbi.sbi)
  if (websiteUrl) {
    const cleanHost = normalizeText(websiteUrl);
    if (cleanHost) {
      const byDomain = BRAND_CATALOG.find((b) =>
        b.verifiedDomains.some((d) => cleanHost === d || cleanHost.endsWith(`.${d}`))
      );
      if (byDomain) return byDomain;
    }
  }

  const cleanTitle = normalizeText(title);
  if (!cleanTitle) return null;

  // Never auto-guess an ambiguous root name without an explicit brandId or domain
  const exactHits = BRAND_CATALOG.filter(
    (b) =>
      b.displayName.toLowerCase() === cleanTitle ||
      b.aliases.some((a) => a.toLowerCase() === cleanTitle)
  );
  if (exactHits.length === 1) {
    const hit = exactHits[0];
    if (hit.ambiguousKeys?.includes(cleanTitle)) {
      // Allow e.g. exact displayName match ("Google" or "Amazon") only if full displayName matched,
      // while generic shorthand like "sbi" waits for explicit selection
      if (hit.displayName.toLowerCase() === cleanTitle) return hit;
      return null;
    }
    return hit;
  }

  return null;
}

/**
 * Produces deterministic, tasteful 1-2 character initials for unknown/unmatched services.
 */
export function deriveBrandMonogram(title: string): string {
  const words = title
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'LK';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
