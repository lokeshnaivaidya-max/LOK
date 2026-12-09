import { BRAND_CATALOG, getBrandById } from './brandCatalog';
import type { BrandEntry, BrandMatchResult } from './brandTypes';

function normalizeText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '')
    .replace(/\s+/g, ' ');
}

function splitHostAndPath(raw: string): { host: string; full: string } {
  const cleaned = normalizeText(raw);
  const slashIdx = cleaned.indexOf('/');
  const host = (slashIdx === -1 ? cleaned : cleaned.slice(0, slashIdx)).split(':')[0];
  const pathPart = slashIdx === -1 ? '' : cleaned.slice(slashIdx);
  return { host, full: `${host}${pathPart}` };
}

function scoreDomainMatch(
  inputHost: string,
  inputFull: string,
  brand: BrandEntry
): { score: number; matchType: 'subdomain' | 'domain'; matchedToken: string } | null {
  if (!inputHost) return null;

  let best: { score: number; matchType: 'subdomain' | 'domain'; matchedToken: string } | null = null;

  for (const rawDomain of brand.verifiedDomains) {
    const dLower = rawDomain.toLowerCase();
    if (dLower.includes('/')) {
      if (inputFull === dLower || inputFull.startsWith(`${dLower}/`) || inputFull.startsWith(`${dLower}?`)) {
        const score = 140 + dLower.length * 0.05;
        if (!best || score > best.score) {
          best = { score, matchType: 'subdomain', matchedToken: rawDomain };
        }
      }
      continue;
    }

    if (inputHost === dLower) {
      const isSub = dLower.split('.').length >= 3;
      const score = isSub ? 132 + dLower.length * 0.05 : 126 + dLower.length * 0.05;
      if (!best || score > best.score) {
        best = {
          score,
          matchType: isSub ? 'subdomain' : 'domain',
          matchedToken: rawDomain,
        };
      }
      continue;
    }

    if (inputHost.endsWith(`.${dLower}`)) {
      const isSub = dLower.split('.').length >= 3;
      const score = 116 + dLower.length * 0.1;
      if (!best || score > best.score) {
        best = {
          score,
          matchType: isSub ? 'subdomain' : 'domain',
          matchedToken: rawDomain,
        };
      }
    }
  }

  return best;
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
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[m][n];
}

function scoreCandidate(rawQuery: string, brand: BrandEntry): BrandMatchResult | null {
  const { host, full } = splitHostAndPath(rawQuery);
  const queryNoPath = host;
  const query = normalizeText(rawQuery);

  // 1. Exact domain / subdomain / host+path check first if input resembles URL or domain
  if (query.includes('.') || query.includes('/')) {
    const domHit = scoreDomainMatch(host, full, brand);
    if (domHit) {
      return {
        brand,
        score: domHit.score,
        matchType: domHit.matchType,
        matchedToken: domHit.matchedToken,
      };
    }
  }

  const nameLower = brand.displayName.toLowerCase();
  const compactQuery = query.replace(/[^a-z0-9]/g, '');
  const compactName = nameLower.replace(/[^a-z0-9]/g, '');

  // 2. Exact display name
  if (nameLower === query || (compactQuery && compactName === compactQuery)) {
    return { brand, score: 124, matchType: 'exact_name', matchedToken: brand.displayName };
  }

  // 3. Exact alias or abbreviation
  const exactAliasTokens = [...brand.aliases, ...(brand.abbreviations ?? [])];
  for (const alias of exactAliasTokens) {
    const aliasLower = alias.toLowerCase();
    const compactAlias = aliasLower.replace(/[^a-z0-9]/g, '');
    if (aliasLower === query || (compactQuery && compactAlias === compactQuery)) {
      return { brand, score: 116, matchType: 'exact_alias', matchedToken: alias };
    }
  }

  // 4. Exact historical name (e.g., Bard -> Google Gemini, Twitter -> X, Hotstar -> JioHotstar)
  for (const hist of brand.historicalNames ?? []) {
    const histLower = hist.toLowerCase();
    const compactHist = histLower.replace(/[^a-z0-9]/g, '');
    if (histLower === query || (compactQuery && compactHist === compactQuery)) {
      return { brand, score: 112, matchType: 'exact_alias', matchedToken: hist };
    }
  }

  // 5. Domain root match (e.g. "hdfcbank.com", "github", "chatgpt.com")
  const domHit = scoreDomainMatch(host, full, brand);
  if (domHit) {
    return {
      brand,
      score: domHit.score,
      matchType: domHit.matchType,
      matchedToken: domHit.matchedToken,
    };
  }
  for (const domain of brand.verifiedDomains) {
    const dLower = domain.toLowerCase();
    const hostRoot = dLower.split('.')[0];
    if (hostRoot === queryNoPath && hostRoot.length >= 2) {
      return { brand, score: 108, matchType: 'domain', matchedToken: domain };
    }
  }

  // 6. Prefix matches (high priority for interactive autocomplete)
  if (nameLower.startsWith(query)) {
    return { brand, score: 94, matchType: 'prefix', matchedToken: brand.displayName };
  }
  for (const alias of exactAliasTokens) {
    if (alias.toLowerCase().startsWith(query)) {
      return { brand, score: 88, matchType: 'prefix', matchedToken: alias };
    }
  }
  for (const hist of brand.historicalNames ?? []) {
    if (hist.toLowerCase().startsWith(query)) {
      return { brand, score: 82, matchType: 'prefix', matchedToken: hist };
    }
  }
  for (const domain of brand.verifiedDomains) {
    if (domain.toLowerCase().includes(query)) {
      return { brand, score: 78, matchType: 'domain', matchedToken: domain };
    }
  }

  // 7. Substring containment
  if (nameLower.includes(query)) {
    return { brand, score: 72, matchType: 'contains', matchedToken: brand.displayName };
  }
  for (const alias of [...exactAliasTokens, ...(brand.historicalNames ?? [])]) {
    if (alias.toLowerCase().includes(query)) {
      return { brand, score: 68, matchType: 'contains', matchedToken: alias };
    }
  }

  // 8. Fuzzy typo tolerance (queries >= 4 chars so short abbreviations stay clean)
  if (compactQuery.length >= 4) {
    const maxAllowed = compactQuery.length >= 7 ? 2 : 1;
    const candidates = [brand.displayName, ...brand.aliases, ...(brand.historicalNames ?? [])];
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

const FLAGSHIP_DISAMBIGUATION_IDS = new Set([
  'google',
  'gmail',
  'google-gemini',
  'google-drive',
  'google-cloud',
  'google-photos',
  'google-pay',
  'youtube',
  'sbi',
  'yono-sbi',
  'amazon',
  'amazon-in',
  'aws',
  'prime-video',
  'openai',
  'chatgpt',
  'anthropic',
  'claude',
  'microsoft',
  'outlook',
  'onedrive',
  'azure',
  'microsoft-copilot',
  'github',
  'github-copilot',
  'protean-pan',
  'nsdl',
  'utiitsl-pan',
  'incometax',
]);

/**
 * Identifies generic personal identity documents (such as "PAN Card" or
 * "Permanent Account Number") that do not correspond to a third-party corporate portal.
 */
export function isNeutralIdentityDocument(
  brandId: string | undefined,
  title: string,
  websiteUrl?: string
): boolean {
  if (brandId === 'pan-services' || brandId === 'pan-card') {
    return true;
  }
  if (brandId || websiteUrl?.trim()) {
    return false;
  }
  const cleanTitle = title.trim();
  if (!cleanTitle) return false;
  if (/\b(protean|nsdl|utiitsl|income\s*tax|e-?filing)\b/i.test(cleanTitle)) {
    return false;
  }
  return /\b(pan\s*card|permanent\s*account\s*number)\b/i.test(cleanTitle);
}

/**
 * Pure local search over the curated brand registry.
 * Ranks exact product subdomains before broader parent domains.
 */
export function searchBrands(rawQuery: string, limit = 10): BrandMatchResult[] {
  const query = normalizeText(rawQuery);
  if (!query) {
    return [];
  }

  const matches: BrandMatchResult[] = [];
  for (const brand of BRAND_CATALOG) {
    const m = scoreCandidate(rawQuery, brand);
    if (m) {
      if (brand.ambiguousKeys?.includes(query)) {
        m.score += FLAGSHIP_DISAMBIGUATION_IDS.has(brand.id) ? 14 : 6;
      }
      matches.push(m);
    }
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.brand.displayName.localeCompare(b.brand.displayName);
  });

  return matches.slice(0, limit);
}

/**
 * Detects whether a search query matches multiple sibling or ambiguous services
 * (e.g. "sbi" -> SBI / YONO SBI; "google" -> Google / Gmail / Gemini; "openai" -> OpenAI / ChatGPT)
 * so the UI invites explicit disambiguation instead of silent guesswork.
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
 * Resolves a stored brandId or performs highest-specificity domain/title resolution.
 * Product subdomains (e.g. gemini.google.com, mail.google.com, drive.google.com,
 * cloud.google.com, github.com/features/copilot) always beat broader parent domains.
 */
export function resolveItemBrand(
  brandId: string | undefined,
  title: string,
  websiteUrl?: string
): BrandEntry | null {
  if (isNeutralIdentityDocument(brandId, title, websiteUrl)) {
    return null;
  }

  if (brandId) {
    return getBrandById(brandId);
  }

  if (websiteUrl) {
    const { host, full } = splitHostAndPath(websiteUrl);
    if (host) {
      let bestBrand: BrandEntry | null = null;
      let bestScore = -1;
      for (const brand of BRAND_CATALOG) {
        const hit = scoreDomainMatch(host, full, brand);
        if (hit && hit.score > bestScore) {
          bestScore = hit.score;
          bestBrand = brand;
        }
      }
      if (bestBrand) return bestBrand;
    }
  }

  const cleanTitle = normalizeText(title);
  if (!cleanTitle) return null;

  const exactHits = BRAND_CATALOG.filter(
    (b) =>
      b.displayName.toLowerCase() === cleanTitle ||
      b.aliases.some((a) => a.toLowerCase() === cleanTitle) ||
      (b.abbreviations ?? []).some((a) => a.toLowerCase() === cleanTitle) ||
      (b.historicalNames ?? []).some((h) => h.toLowerCase() === cleanTitle)
  );

  if (exactHits.length === 1) {
    const hit = exactHits[0];
    if (hit.ambiguousKeys?.includes(cleanTitle)) {
      if (hit.displayName.toLowerCase() === cleanTitle) return hit;
      return null;
    }
    return hit;
  }

  // If multiple hits share a historical name or alias, prefer exact displayName match
  const displayHit = exactHits.find((b) => b.displayName.toLowerCase() === cleanTitle);
  if (displayHit) {
    return displayHit;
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
