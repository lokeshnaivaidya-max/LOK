import React from 'react';
import {
  Code2,
  CreditCard,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  IdCard,
  KeyRound,
  Landmark,
  Mail,
  Shield,
  UserCheck,
  Wifi,
} from 'lucide-react';
import type { BuiltInCategory } from '../../types/vault';
import {
  deriveBrandMonogram,
  isNeutralIdentityDocument,
  resolveItemBrand,
} from '../../lib/brands/brandSearch';
import { SAFE_RASTER_DATA_URL_REGEX } from '../../lib/security/validation';
import { BrandLogoMark, ICON_SIZE_MAP, LokBrandLogo } from './LokBrandMark';

export { BrandLogoMark, LokBrandLogo };

export const ServiceIcon: React.FC<{
  title: string;
  category: BuiltInCategory;
  brandId?: string;
  websiteUrl?: string;
  customLogoDataUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ title, category, brandId, websiteUrl, customLogoDataUrl, size = 'md' }) => {
  const dims = ICON_SIZE_MAP[size];

  // 1. User-selected raster custom PNG/JPEG/WebP image (strictly validated)
  if (customLogoDataUrl && SAFE_RASTER_DATA_URL_REGEX.test(customLogoDataUrl)) {
    return (
      <span
        data-icon-kind="custom"
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#090909]/12 bg-white dark:bg-white/95 dark:border-white/20 ${dims.box}`}
        aria-hidden="true"
      >
        <img
          src={customLogoDataUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain block"
          draggable={false}
        />
      </span>
    );
  }

  // 2. Neutral identity document icon for generic personal document records (e.g. PAN Card)
  if (isNeutralIdentityDocument(brandId, title, websiteUrl)) {
    return (
      <span
        data-icon-kind="identity-document"
        className={`inline-flex shrink-0 items-center justify-center border bg-[#FFFFFF] text-[#090909] border-[#090909]/12 dark:bg-[#202020] dark:text-[#EAEAEA] dark:border-white/15 ${dims.box}`}
        aria-hidden="true"
      >
        <IdCard className={dims.glyph} />
      </span>
    );
  }

  // 3. Stored brandId or exact non-ambiguous local recognition
  const matchedBrand = resolveItemBrand(brandId, title, websiteUrl);
  if (matchedBrand) {
    return <BrandLogoMark monochrome brand={matchedBrand} size={size} />;
  }

  // 4. Neutral fallback monogram / category glyph for unknown or non-brand items
  const cleanTitle = title.trim();
  const swatch =
    category === 'developer'
      ? 'bg-[#090909] text-[#FFFFFF] dark:bg-[#262626]'
      : category === 'api_keys'
        ? 'bg-[#EAEAEA] text-[#333333] dark:bg-[#262626] dark:text-[#EAEAEA]'
        : category === 'wifi'
          ? 'bg-[#EAEAEA] text-[#333333] dark:bg-[#262626] dark:text-[#EAEAEA]'
          : category === 'social'
            ? 'bg-[#EAEAEA] text-[#333333] dark:bg-[#262626] dark:text-[#EAEAEA]'
            : category === 'banking' || category === 'cards'
              ? 'bg-[#EAEAEA] text-[#090909] dark:bg-[#262626] dark:text-[#EAEAEA]'
              : 'bg-[#FFFFFF] text-[#535353] border border-[#090909]/12 dark:bg-[#262626] dark:text-[#CCCCCC] dark:border-white/15';

  const isNonBrandFunctionalCategory =
    category === 'wifi' || category === 'notes' || category === 'cards';

  if (!isNonBrandFunctionalCategory && cleanTitle.length >= 2) {
    const monogram = deriveBrandMonogram(cleanTitle);
    return (
      <span
        data-icon-kind="monogram"
        className={`inline-flex shrink-0 items-center justify-center font-sans font-semibold tracking-tight ${dims.box} ${dims.text} ${swatch}`}
        aria-hidden="true"
      >
        {monogram}
      </span>
    );
  }

  const iconClass = dims.glyph;
  const glyph = (() => {
    if (category === 'developer') return <Code2 className={iconClass} />;
    if (category === 'api_keys') return <KeyRound className={iconClass} />;
    if (category === 'wifi') return <Wifi className={iconClass} />;
    if (category === 'email') return <Mail className={iconClass} />;
    if (category === 'banking') return <Landmark className={iconClass} />;
    if (category === 'cards') return <CreditCard className={iconClass} />;
    if (category === 'college') return <GraduationCap className={iconClass} />;
    if (category === 'gaming') return <Gamepad2 className={iconClass} />;
    if (category === 'notes') return <FileText className={iconClass} />;
    if (category === 'personal') return <UserCheck className={iconClass} />;
    if (category === 'social') return <Globe className={iconClass} />;
    return <Shield className={iconClass} />;
  })();

  return (
    <span
      data-icon-kind="category"
      className={`inline-flex shrink-0 items-center justify-center ${dims.box} ${swatch}`}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
};
