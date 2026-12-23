import React, { useEffect, useState } from 'react';
import type { BrandSurfaceHint } from '../../lib/brands/brandTypes';

export interface BrandMarkVisual {
  id: string;
  displayName: string;
  assetPath: string;
  surfaceHint: BrandSurfaceHint;
}

interface LokBrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  surface?: 'light' | 'dark';
  className?: string;
}

function quickMonogram(title: string): string {
  const words = title
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'LK';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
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
    <span className={`lok-brand-logo inline-flex items-center shrink-0 select-none ${containerClass} ${className}`}>
      <picture>
        <source srcSet="/brand/logo-ui.webp" type="image/webp" />
        <img
          src="/brand/logo-ui.png"
          alt="LOK — Lock. Organize. Keep."
          width={pxSize}
          height={pxSize}
          decoding="async"
          fetchPriority={size === 'lg' ? 'high' : 'auto'}
          className={`${dimensionClass} aspect-square object-contain block`}
          draggable={false}
        />
      </picture>
    </span>
  );
};

export const ICON_SIZE_MAP = {
  sm: { box: 'h-7 w-7 rounded-md p-1', glyph: 'h-3.5 w-3.5', text: 'text-[10px]' },
  md: { box: 'h-8 w-8 rounded-md p-1', glyph: 'h-4 w-4', text: 'text-[11px]' },
  lg: { box: 'h-11 w-11 rounded-lg p-1.5', glyph: 'h-5 w-5', text: 'text-xs' },
} as const;

export const BrandLogoMark: React.FC<{
  brand: BrandMarkVisual;
  monochrome?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ brand, monochrome = false, size = 'md', className = '' }) => {
  const dims = ICON_SIZE_MAP[size];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand.assetPath]);

  const surfaceClasses =
    monochrome
      ? (brand.surfaceHint === 'dark'
        ? 'bg-[#090909] border-[#090909]/15 dark:bg-[#121212] dark:border-white/20'
        : 'bg-white border-[#090909]/10 dark:bg-white/95 dark:border-white/20')
      : brand.surfaceHint === 'dark'
      ? 'bg-[#18213B] border-[#171D30]/15 dark:bg-[#0E1426] dark:border-white/20'
      : 'bg-white border-[#171D30]/10 dark:bg-white/95 dark:border-white/20';

  if (imgFailed) {
    return (
      <span
        data-brand-id={brand.id}
        data-icon-kind="fallback-monogram"
        className={`inline-flex shrink-0 items-center justify-center border font-sans font-semibold tracking-tight ${monochrome ? 'bg-[#FFFFFF] text-[#090909] border-[#090909]/12 dark:bg-[#262626] dark:text-[#EEEEEE] dark:border-white/15' : 'bg-[#F6F7FA] text-[#18213B] border-[#171D30]/12 dark:bg-[#222D4F] dark:text-[#EEF1FC] dark:border-white/15'} ${dims.box} ${dims.text} ${className}`}
        aria-hidden="true"
      >
        {quickMonogram(brand.displayName)}
      </span>
    );
  }

  const pxSize = size === 'sm' ? 20 : size === 'lg' ? 32 : 24;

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
        width={pxSize}
        height={pxSize}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-contain block"
        draggable={false}
      />
    </span>
  );
};

export type PublicShowcaseBrandId =
  | 'github'
  | 'gmail'
  | 'sbi'
  | 'instagram'
  | 'microsoft'
  | 'google';

export const PUBLIC_SHOWCASE_BRANDS: Record<PublicShowcaseBrandId, BrandMarkVisual> = {
  github: {
    id: 'github',
    displayName: 'GitHub',
    assetPath: '/brands/developer/github.svg',
    surfaceHint: 'light',
  },
  gmail: {
    id: 'gmail',
    displayName: 'Gmail',
    assetPath: '/brands/email/gmail.svg',
    surfaceHint: 'light',
  },
  sbi: {
    id: 'sbi',
    displayName: 'State Bank of India',
    assetPath: '/brands/banking/sbi.svg',
    surfaceHint: 'light',
  },
  instagram: {
    id: 'instagram',
    displayName: 'Instagram',
    assetPath: '/brands/social/instagram.svg',
    surfaceHint: 'light',
  },
  microsoft: {
    id: 'microsoft',
    displayName: 'Microsoft',
    assetPath: '/brands/productivity/microsoft.svg',
    surfaceHint: 'light',
  },
  google: {
    id: 'google',
    displayName: 'Google',
    assetPath: '/brands/productivity/google.svg',
    surfaceHint: 'light',
  },
};

export const PublicBrandMark: React.FC<{
  brandId: PublicShowcaseBrandId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ brandId, size = 'sm', className = '' }) => {
  return <BrandLogoMark brand={PUBLIC_SHOWCASE_BRANDS[brandId]} size={size} className={className} />;
};
