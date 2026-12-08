import React from 'react';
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
 * Renders the official user-uploaded LOK brand logo asset strictly preserving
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
      : 'bg-white rounded-lg p-0.5 border border-[#171D30]/8';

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
  sm: { box: 'h-7 w-7 rounded-md', glyph: 'h-3.5 w-3.5', svg: 'h-4 w-4', text: 'text-[10px]' },
  md: { box: 'h-8 w-8 rounded-md', glyph: 'h-4 w-4', svg: 'h-4.5 w-4.5', text: 'text-[11px]' },
  lg: { box: 'h-11 w-11 rounded-lg', glyph: 'h-5 w-5', svg: 'h-6 w-6', text: 'text-xs' },
} as const;

export const BrandLogoMark: React.FC<{
  brand: BrandEntry;
  size?: 'sm' | 'md' | 'lg';
}> = ({ brand, size = 'md' }) => {
  const reactUid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const dims = ICON_SIZE_MAP[size];
  const spec = brand.logo;

  if (spec.kind === 'simple-icon') {
    const isDarkFill =
      spec.hex.toLowerCase() === '#000000' ||
      spec.hex.toLowerCase() === '#181717' ||
      spec.hex.toLowerCase() === '#111827';
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-[#171D30]/10 bg-white ${dims.box}`}
        aria-hidden="true"
      >
        <svg
          viewBox={spec.viewBox ?? '0 0 24 24'}
          className={dims.svg}
          fill={isDarkFill ? '#171D30' : spec.hex}
          role="img"
        >
          <path d={spec.path} />
        </svg>
      </span>
    );
  }

  const hasCustomBg = Boolean(spec.background);
  const gradientPrefix = `lok-${brand.id}-${reactUid}-`;
  const resolveFill = (rawFill?: string): string => {
    if (!rawFill) return 'none';
    if (rawFill.startsWith('url(#') && rawFill.endsWith(')')) {
      const innerId = rawFill.slice(5, -1);
      return `url(#${gradientPrefix}${innerId})`;
    }
    return rawFill;
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#171D30]/10 ${dims.box}`}
      style={hasCustomBg ? { backgroundColor: spec.background } : { backgroundColor: '#FFFFFF' }}
      aria-hidden="true"
    >
      <svg viewBox={spec.viewBox} className={dims.svg}>
        {spec.gradients && spec.gradients.length > 0 && (
          <defs>
            {spec.gradients.map((grad) =>
              grad.type === 'radial' ? (
                <radialGradient
                  key={grad.id}
                  id={`${gradientPrefix}${grad.id}`}
                  cx={grad.cx ?? '50%'}
                  cy={grad.cy ?? '50%'}
                  r={grad.r ?? '50%'}
                >
                  {grad.stops.map((stop, sIdx) => (
                    <stop key={sIdx} offset={stop.offset} stopColor={stop.color} />
                  ))}
                </radialGradient>
              ) : (
                <linearGradient
                  key={grad.id}
                  id={`${gradientPrefix}${grad.id}`}
                  x1={grad.x1 ?? '0%'}
                  y1={grad.y1 ?? '0%'}
                  x2={grad.x2 ?? '100%'}
                  y2={grad.y2 ?? '100%'}
                >
                  {grad.stops.map((stop, sIdx) => (
                    <stop key={sIdx} offset={stop.offset} stopColor={stop.color} />
                  ))}
                </linearGradient>
              )
            )}
          </defs>
        )}
        {spec.layers.map((layer, idx) => (
          <path
            key={idx}
            d={layer.d}
            fill={resolveFill(layer.fill)}
            stroke={layer.stroke}
            strokeWidth={layer.strokeWidth}
            fillRule={layer.fillRule}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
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
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#171D30]/12 bg-white ${dims.box}`}
        aria-hidden="true"
      >
        <img
          src={customLogoDataUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain p-0.5"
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

  // 3. Fallback styling
  const cleanTitle = title.trim();
  const swatch =
    category === 'developer'
      ? 'bg-[#18213B] text-[#F6F7FA]'
      : category === 'api_keys'
        ? 'bg-[#FCE0CC] text-[#E77A48]'
        : category === 'wifi'
          ? 'bg-[#DEE3FF] text-[#304DA8]'
          : category === 'social'
            ? 'bg-[#FCE0CC] text-[#E77A48]'
            : category === 'banking' || category === 'cards'
              ? 'bg-[#DEE3FF] text-[#18213B]'
              : category === 'notes'
                ? 'bg-[#F6F7FA] text-[#5E657A] border border-[#171D30]/12'
                : 'bg-[#DEE3FF] text-[#304DA8]';

  // Functional icons for non-brand categories (Wi-Fi networks, secure notes, standalone cards)
  const isNonBrandFunctionalCategory =
    category === 'wifi' || category === 'notes' || category === 'cards';

  if (!isNonBrandFunctionalCategory && cleanTitle.length >= 2) {
    const monogram = deriveBrandMonogram(cleanTitle);
    return (
      <span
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
      className={`inline-flex shrink-0 items-center justify-center ${dims.box} ${swatch}`}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
};
