import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { LokWordmark } from '../branding/LokLogo';
import { ThemeSwitcher } from '../../hooks/useTheme';

interface LandingNavProps {
  onNavigate: (to: string) => void;
  isAuthenticated: boolean;
}

export const LandingNav: React.FC<LandingNavProps> = ({ onNavigate, isAuthenticated }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const linkClass =
    'text-sm text-[#777B72] hover:text-[#191919] dark:text-[#A4AAA1] dark:hover:text-[#F4F4F0] transition-colors whitespace-nowrap shrink-0';

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#F5F3E9]/88 dark:bg-[#101110]/88 backdrop-blur-md py-2.5'
          : 'border-b border-transparent bg-transparent py-4'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          aria-label="LOK Home"
          className="shrink-0"
        >
          <LokWordmark size="sm" />
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          <a
            href="#features"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/#features');
            }}
            className={linkClass}
          >
            Features
          </a>
          <a
            href="#security"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/#security');
            }}
            className={linkClass}
          >
            Security
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/#how-it-works');
            }}
            className={linkClass}
          >
            How it works
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/auth')}
            className={`${linkClass} cursor-pointer`}
          >
            Sign in
          </button>
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <ThemeSwitcher compact />
          <button
            type="button"
            onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
            className="rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-4 py-2 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open vault
          </button>
        </div>

        <div className="flex md:hidden items-center gap-2 shrink-0">
          <ThemeSwitcher compact />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="rounded-lg border border-[#191919]/12 dark:border-[#F4F4F0]/14 p-2 text-[#191919] dark:text-[#F4F4F0] cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#191B19] px-6 py-4 space-y-3">
          <div className="flex flex-col space-y-2.5">
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                setMobileOpen(false);
                onNavigate('/#features');
              }}
              className="text-sm py-1"
            >
              Features
            </a>
            <a
              href="#security"
              onClick={(e) => {
                e.preventDefault();
                setMobileOpen(false);
                onNavigate('/#security');
              }}
              className="text-sm py-1"
            >
              Security
            </a>
            <a
              href="#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                setMobileOpen(false);
                onNavigate('/#how-it-works');
              }}
              className="text-sm py-1"
            >
              How it works
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('/auth');
              }}
              className="text-left text-sm py-1 cursor-pointer"
            >
              Sign in
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate(isAuthenticated ? '/vault' : '/auth');
            }}
            className="w-full rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-4 py-2.5 text-xs font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
          >
            Open vault
          </button>
        </div>
      )}
    </header>
  );
};
