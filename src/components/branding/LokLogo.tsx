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
        alt="LOK"
        className={`${dimensionClass} aspect-square object-contain block`}
        draggable={false}
      />
    </span>
  );
};

export const ServiceIcon: React.FC<{
  title: string;
  category: BuiltInCategory;
  size?: 'sm' | 'md' | 'lg';
}> = ({ title, category, size = 'md' }) => {
  const lower = title.toLowerCase();
  const boxClass =
    size === 'sm'
      ? 'h-7 w-7 rounded-md'
      : size === 'lg'
        ? 'h-11 w-11 rounded-lg'
        : 'h-8 w-8 rounded-md';
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  const swatch =
    lower.includes('github') || category === 'developer'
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

  const glyph = (() => {
    if (lower.includes('github') || category === 'developer') return <Code2 className={iconClass} />;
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
      className={`inline-flex shrink-0 items-center justify-center ${boxClass} ${swatch}`}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
};
