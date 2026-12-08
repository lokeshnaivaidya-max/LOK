import type { BuiltInCategory } from '../../types/vault';

export type BrandCategory =
  | 'Indian Banking'
  | 'Indian Payments & Fintech'
  | 'Indian Government'
  | 'Indian Telecom'
  | 'International Banking'
  | 'Email & Productivity'
  | 'Developer & Cloud'
  | 'AI Platforms'
  | 'Social Media'
  | 'Shopping & Food'
  | 'Streaming & Media'
  | 'Gaming'
  | 'Education'
  | 'Travel & Mobility'
  | 'Healthcare'
  | 'Utilities & Security';

export interface VectorLayer {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fillRule?: 'evenodd' | 'nonzero';
}

export interface BrandGradientSpec {
  id: string;
  type: 'linear' | 'radial';
  x1?: string;
  y1?: string;
  x2?: string;
  y2?: string;
  cx?: string;
  cy?: string;
  r?: string;
  stops: Array<{ offset: string; color: string }>;
}

export type BrandLogoSpec =
  | {
      kind: 'simple-icon';
      path: string;
      hex: string;
      viewBox?: string;
    }
  | {
      kind: 'vector';
      viewBox: string;
      background?: string;
      gradients?: BrandGradientSpec[];
      layers: VectorLayer[];
    };

export interface BrandEntry {
  id: string;
  displayName: string;
  aliases: string[];
  verifiedDomains: string[];
  primaryDomain: string;
  category: BrandCategory;
  vaultCategory: BuiltInCategory;
  brandColor: string;
  logo: BrandLogoSpec;
  ambiguousKeys?: string[];
  attribution: string;
}

export interface BrandMatchResult {
  brand: BrandEntry;
  score: number;
  matchType: 'exact_name' | 'exact_alias' | 'domain' | 'prefix' | 'contains' | 'fuzzy';
  matchedToken: string;
}
