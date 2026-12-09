import type { BuiltInCategory } from '../../types/vault';

export type BrandAssetFolder =
  | 'ai'
  | 'banking'
  | 'payments'
  | 'social'
  | 'developer'
  | 'cloud'
  | 'email'
  | 'education'
  | 'government'
  | 'shopping'
  | 'entertainment'
  | 'gaming'
  | 'telecom'
  | 'travel'
  | 'healthcare'
  | 'productivity'
  | 'utilities';

export type BrandCategory =
  | 'AI'
  | 'Banking'
  | 'Payments'
  | 'Social Media'
  | 'Developer Tools'
  | 'Cloud'
  | 'Email'
  | 'Education'
  | 'Government'
  | 'Shopping'
  | 'Entertainment'
  | 'Gaming'
  | 'Telecom'
  | 'Travel'
  | 'Healthcare'
  | 'Productivity'
  | 'Utilities';

export type BrandSurfaceHint = 'light' | 'dark' | 'any';

export interface BrandEntry {
  id: string;
  displayName: string;
  aliases: string[];
  abbreviations?: string[];
  historicalNames?: string[];
  verifiedDomains: string[];
  primaryDomain: string;
  category: BrandCategory;
  assetCategory: BrandAssetFolder;
  vaultCategory: BuiltInCategory;
  brandColor: string;
  assetPath: string;
  assetFormat: 'svg' | 'png' | 'webp';
  surfaceHint: BrandSurfaceHint;
  source: string;
  license: string;
  attribution: string;
  ambiguousKeys?: string[];
  legacyIds?: string[];
  status?: 'active' | 'rebranded' | 'discontinued';
  statusNote?: string;
}

export interface BrandMatchResult {
  brand: BrandEntry;
  score: number;
  matchType:
    | 'exact_name'
    | 'exact_alias'
    | 'subdomain'
    | 'domain'
    | 'prefix'
    | 'contains'
    | 'fuzzy';
  matchedToken: string;
}
