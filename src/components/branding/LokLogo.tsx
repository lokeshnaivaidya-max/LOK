import React, { useEffect, useState } from 'react';
import {
  Code2,
  CreditCard,
  FileText,
  Gamepad2,
  Globe,
  GraduationCap,
  KeyRound,
  Landmark,
  Mail,
  Shield,
  UserCheck,
  Wifi,
} from 'lucide-react';
import type { BuiltInCategory } from '../../types/vault';
import type { BrandEntry } from '../../lib/brands/brandTypes';
import { deriveBrandMonogram, resolveItemBrand } from '../../lib/brands/brandSearch';
import { SAFE_RASTER_DATA_URL_REGEX } from '../../lib/security/validation';

interface LokBrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  surface?: 'light' | 'dark';
  className?: string;
}

/**
 * Renders the official LOK brand logo asset strictly preserving
 * its original aspect ratio, proportions, colors, typography, and artwork.
 */
export const LokBrandLogo: React.FC<LokBrandLogoProps> = ({
  size = 'md',
  surface = 'light',
  className = '',
}) => {
  const pxSize = size === 'xs' ? 32 : size === 'sm' ? 36 : size === 'lg' ? 56 : 40;
  const dimensionClass =
    size === 'xs'
      ? 'h-8 w-8'
      : size === 'sm'
        ? 'h-9 w-9'
        : size === 'lg'
          ? 'h-14 w-14'
          : 'h-10 w-10';

  const containerClass =
    surface === 'dark'
      ? 'bg-white rounded-lg p-0.5 ring-1 ring-white/25'
      : 'bg-white rounded-lg p-0.5 border border-[#171D30]/8 dark:border-transparent dark:ring-1 dark:ring-white/25';

  return (
    <span className={`inline-flex items-center shrink-0 select-none ${containerClass} ${className}`}>
      <img
        src="/brand/logo.png"
        alt="LOK — Lock. Organize. Keep."
        width={pxSize}
        height={pxSize}
        decoding="async"
        fetchPriority={size === 'lg' ? 'high' : 'auto'}
        className={`${dimensionClass} aspect-square object-contain block`}
        draggable={false}
      />
    </span>
  );
};

const ICON_SIZE_MAP = {
  sm: { box: 'h-7 w-7 rounded-md p-1', glyph: 'h-3.5 w-3.5', text: 'text-[10px]' },
  md: { box: 'h-8 w-8 rounded-md p-1', glyph: 'h-4 w-4', text: 'text-[11px]' },
  lg: { box: 'h-11 w-11 rounded-lg p-1.5', glyph: 'h-5 w-5', text: 'text-xs' },
} as const;

export const BrandLogoMark: React.FC<{
  brand: BrandEntry;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ brand, size = 'md', className = '' }) => {
  const dims = ICON_SIZE_MAP[size];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand.assetPath]);

  const surfaceClasses =
    brand.surfaceHint === 'dark'
      ? 'bg-[#18213B] border-[#171D30]/15 dark:bg-[#0E1426] dark:border-white/20'
      : 'bg-white border-[#171D30]/10 dark:bg-white/95 dark:border-white/20';

  if (imgFailed) {
    return (
      <span
        data-brand-id={brand.id}
        data-icon-kind="fallback-monogram"
        className={`inline-flex shrink-0 items-center justify-center border font-sans font-semibold tracking-tight bg-[#F6F7FA] text-[#18213B] border-[#171D30]/12 dark:bg-[#222D4F] dark:text-[#EEF1FC] dark:border-white/15 ${dims.box} ${dims.text} ${className}`}
        aria-hidden="true"
      >
        {deriveBrandMonogram(brand.displayName)}
      </span>
    );
  }

  return (
    <span
      data-brand-id={brand.id}
      data-icon-kind="brand"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border select-none ${surfaceClasses} ${dims.box} ${className}`}
      aria-hidden="true"
    >
      <img
        src={brand.assetPath}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-contain block"
        draggable={false}
      />
    </span>
  );
};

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
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#171D30]/12 bg-white dark:bg-white/95 dark:border-white/20 ${dims.box}`}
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

  // 2. Stored brandId or exact non-ambiguous local recognition
  const matchedBrand = resolveItemBrand(brandId, title, websiteUrl);
  if (matchedBrand) {
    return <BrandLogoMark brand={matchedBrand} size={size} />;
  }

  // 3. Neutral fallback monogram / category glyph for unknown or non-brand items
  const cleanTitle = title.trim();
  const swatch =
    category === 'developer'
      ? 'bg-[#18213B] text-[#F6F7FA] dark:bg-[#222D4F]'
      : category === 'api_keys'
        ? 'bg-[#FCE0CC] text-[#B85324] dark:bg-[#3A2824] dark:text-[#FCE0CC]'
        : category === 'wifi'
          ? 'bg-[#DEE3FF] text-[#304DA8] dark:bg-[#222D4F] dark:text-[#DEE3FF]'
          : category === 'social'
            ? 'bg-[#FCE0CC] text-[#B85324] dark:bg-[#3A2824] dark:text-[#FCE0CC]'
            : category === 'banking' || category === 'cards'
              ? 'bg-[#DEE3FF] text-[#18213B] dark:bg-[#222D4F] dark:text-[#DEE3FF]'
              : 'bg-[#F6F7FA] text-[#5E657A] border border-[#171D30]/12 dark:bg-[#222D4F] dark:text-[#C5CCE3] dark:border-white/15';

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
