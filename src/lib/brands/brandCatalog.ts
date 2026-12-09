import rawRegistry from './brandRegistry.json';
import type { BrandCategory, BrandEntry } from './brandTypes';

export const BRAND_CATALOG: BrandEntry[] = rawRegistry as BrandEntry[];

export const BRAND_CATEGORIES: BrandCategory[] = [
  'AI',
  'Banking',
  'Payments',
  'Social Media',
  'Developer Tools',
  'Cloud',
  'Email',
  'Education',
  'Government',
  'Shopping',
  'Entertainment',
  'Gaming',
  'Telecom',
  'Travel',
  'Healthcare',
  'Productivity',
  'Utilities',
];

const BRAND_BY_ID = new Map<string, BrandEntry>();

for (const brand of BRAND_CATALOG) {
  BRAND_BY_ID.set(brand.id, brand);
  if (brand.legacyIds) {
    for (const legacyId of brand.legacyIds) {
      if (!BRAND_BY_ID.has(legacyId)) {
        BRAND_BY_ID.set(legacyId, brand);
      }
    }
  }
}

export function getBrandById(brandId?: string | null): BrandEntry | null {
  if (!brandId) return null;
  return BRAND_BY_ID.get(brandId) ?? null;
}

export function getBrandsByCategory(category: BrandCategory): BrandEntry[] {
  return BRAND_CATALOG.filter((b) => b.category === category);
}
