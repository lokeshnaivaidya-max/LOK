import React, { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { LokBrandLogo } from '../branding/LokLogo';

interface LandingNavProps {
  onNavigate: (to: string) => void;
  isAuthenticated: boolean;
  activeSection?: 'hero' | 'features' | 'privacy' | 'how-it-works';
}

export const LandingNav: React.FC<LandingNavProps> = ({
  onNavigate,
  isAuthenticated,
  activeSection = 'hero',
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const linkClass = (section: LandingNavProps['activeSection']) =>
    `text-[13px] transition-colors cursor-pointer whitespace-nowrap ${
      activeSection === section
        ? 'text-[#E77A48] font-medium'
        : 'text-[#171D30]/75 hover:text-[#171D30]'
    }`;

  const jumpTo = (id: string) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#171D30]/8 bg-[#F6F7FA]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6 lg:px-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 shrink-0"
          aria-label="LOK home"
        >
          <LokBrandLogo size="sm" surface="light" />
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7"
        >
          <button
            type="button"
            onClick={() => jumpTo('lock')}
            className={linkClass('features')}
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => jumpTo('privacy')}
            className={linkClass('privacy')}
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => jumpTo('keep')}
            className={linkClass('how-it-works')}
          >
            How it works
          </button>
        </nav>

        <div className="flex items-center gap-4 shrink-0">
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => onNavigate('/auth')}
              className="hidden sm:inline-block text-[13px] text-[#171D30]/80 hover:text-[#171D30] transition-colors cursor-pointer"
            >
              Sign in
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#18213B] px-4 py-2 text-[13px] font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open vault</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#171D30] hover:bg-[#171D30]/6 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#171D30]/10 bg-[#F6F7FA] px-6 py-4 space-y-3 md:hidden">
          <div className="flex flex-col space-y-2.5 text-sm">
            <button
              type="button"
              onClick={() => jumpTo('lock')}
              className="text-left py-1 text-[#171D30] cursor-pointer"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => jumpTo('privacy')}
              className="text-left py-1 text-[#171D30] cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => jumpTo('keep')}
              className="text-left py-1 text-[#171D30] cursor-pointer"
            >
              How it works
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate('/auth');
                }}
                className="text-left py-1 text-[#304DA8] font-medium cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
