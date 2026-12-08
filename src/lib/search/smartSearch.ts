import type { BuiltInCategory, VaultItem } from '../../types/vault';
import { getBrandById } from '../brands/brandCatalog';

export interface SmartSearchMatch {
  item: VaultItem;
  score: number;
  matchedIntent: string | null;
}

const STOP_WORDS = new Set([
  'show', 'find', 'get', 'open', 'my', 'the', 'a', 'an', 'for', 'me',
  'credentials', 'credential', 'creds', 'account', 'accounts', 'info',
  'information', 'details', 'all', 'please', 'list', 'passwords', 'password',
]);

const CATEGORY_ALIASES: Record<string, BuiltInCategory[]> = {
  email: ['email'],
  mail: ['email'],
  inbox: ['email'],
  social: ['social'],
  instagram: ['social'],
  ig: ['social'],
  x: ['social'],
  twitter: ['social'],
  linkedin: ['social'],
  developer: ['developer', 'api_keys'],
  dev: ['developer', 'api_keys'],
  github: ['developer'],
  gh: ['developer'],
  gitlab: ['developer'],
  ssh: ['developer'],
  database: ['developer'],
  db: ['developer'],
  api: ['api_keys', 'developer'],
  key: ['api_keys', 'developer'],
  keys: ['api_keys', 'developer'],
  token: ['api_keys', 'developer'],
  tokens: ['api_keys', 'developer'],
  bank: ['banking'],
  banking: ['banking'],
  finance: ['banking'],
  financial: ['banking'],
  card: ['cards'],
  cards: ['cards'],
  credit: ['cards'],
  debit: ['cards'],
  wifi: ['wifi'],
  'wi-fi': ['wifi'],
  wireless: ['wifi'],
  router: ['wifi'],
  network: ['wifi'],
  college: ['college'],
  university: ['college'],
  uni: ['college'],
  school: ['college'],
  student: ['college'],
  edu: ['college'],
  gaming: ['gaming'],
  game: ['gaming'],
  steam: ['gaming'],
  playstation: ['gaming'],
  xbox: ['gaming'],
  nintendo: ['gaming'],
  note: ['notes'],
  notes: ['notes'],
  secure: ['notes'],
  personal: ['personal'],
  identity: ['personal'],
};

const KEYWORD_SYNONYMS: Record<string, string[]> = {
  ig: ['instagram'],
  gh: ['github'],
  'wi-fi': ['wifi'],
  uni: ['college', 'university'],
};

export function smartSearchVault(items: VaultItem[], rawQuery: string): SmartSearchMatch[] {
  const active = items.filter((item) => !item.trashedAt);
  const query = rawQuery.trim().toLowerCase();

  if (!query) {
    return active.map((item) => ({
      item,
      score: item.favorite ? 2 : 1,
      matchedIntent: null,
    }));
  }

  // Handle special natural-language intents locally
  if (/(recent|recently added|latest|newest)/i.test(query)) {
    return [...active]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((item, idx) => ({
        item,
        score: 100 - idx,
        matchedIntent: 'Recently added',
      }));
  }

  if (/(favorite|favorites|starred)/i.test(query)) {
    return active
      .filter((i) => i.favorite)
      .map((item) => ({
        item,
        score: 90,
        matchedIntent: 'Favorites',
      }));
  }

  const rawTokens = query
    .replace(/[^a-z0-9\-_.@\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const meaningfulTokens = rawTokens.filter((token) => !STOP_WORDS.has(token));
  const searchTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;

  const expandedTokens = new Set<string>(searchTokens);
  const intentCategories = new Set<BuiltInCategory>();
  let matchedIntent: string | null = null;

  for (const token of searchTokens) {
    const mappedCats = CATEGORY_ALIASES[token];
    if (mappedCats) {
      mappedCats.forEach((c) => intentCategories.add(c));
      if (!matchedIntent) {
        matchedIntent = `Filtered by ${mappedCats[0].replace('_', ' ')}`;
      }
    }
    const synonyms = KEYWORD_SYNONYMS[token];
    if (synonyms) {
      synonyms.forEach((s) => expandedTokens.add(s));
    }
  }

  const results: SmartSearchMatch[] = [];

  for (const item of active) {
    let score = 0;
    const title = item.title.toLowerCase();
    const account = item.accountName.toLowerCase();
    const username = item.username.toLowerCase();
    const email = item.email.toLowerCase();
    const url = item.websiteUrl.toLowerCase();
    const tags = item.tags.map((t) => t.toLowerCase());
    const brand = getBrandById(item.brandId);
    const extraMeta = [
      brand?.displayName,
      ...(brand?.aliases ?? []),
      ...(brand?.verifiedDomains ?? []),
      item.bankName,
      item.institution,
      item.wifiSsid,
      item.gamingPlatform,
      item.gamertag,
      item.cardholderName,
      item.cardBrand,
      ...item.customFields.map((f) => f.label),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (intentCategories.has(item.category)) {
      score += 22;
    }

    for (const token of expandedTokens) {
      if (title === token) score += 60;
      else if (title.includes(token)) score += 36;

      if (account.includes(token)) score += 24;
      if (url.includes(token)) score += 22;
      if (username.includes(token)) score += 20;
      if (email.includes(token)) score += 20;
      if (tags.some((t) => t.includes(token))) score += 18;
      if (extraMeta.includes(token)) score += 16;
      if (item.category.replace('_', ' ').includes(token)) score += 15;
      if (item.type.includes(token)) score += 12;
      if (item.notes.toLowerCase().includes(token)) score += 8;
    }

    if (score > 0) {
      if (item.favorite) score += 4;
      results.push({ item, score, matchedIntent });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
