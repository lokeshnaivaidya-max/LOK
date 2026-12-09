import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LokBrandLogo } from '../branding/LokBrandMark';

gsap.registerPlugin(ScrollTrigger);

interface EditorialFooterProps {
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated?: boolean;
}

export const EditorialFooter: React.FC<EditorialFooterProps> = ({
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated = false,
}) => {
  const footerRef = useRef<HTMLElement>(null);
  const year = new Date().getFullYear();

  useEffect(() => {
    if (typeof window === 'undefined' || !footerRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const ctx = gsap.context(() => {
      const letters = gsap.utils.toArray<HTMLElement>('.footer-cinematic-letter');
      if (!letters.length) return;

      // Invisible bottom-up clipping mask title-sequence reveal (2.1s + 0.22s stagger ≈ 2.54s)
      gsap.set(letters, { yPercent: 108 });
      gsap.to(letters, {
        yPercent: 0,
        duration: 2.1,
        stagger: 0.22,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.footer-wordmark-stage',
          start: 'top 86%',
          once: true,
        },
      });
    }, footerRef);

    return () => ctx.revert();
  }, []);

  const handleSpaLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  const linkClass =
    'text-[13px] leading-relaxed text-[#171D30]/80 dark:text-[#D4D4D8] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors whitespace-nowrap cursor-pointer text-left';
  const headingClass =
    'text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] dark:text-[#A1A1AA] pb-2';

  return (
    <footer
      ref={footerRef}
      className="relative w-full bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5] border-t border-[#171D30]/10 dark:border-white/12 overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 pt-14 pb-4 sm:px-8 lg:px-10">
        {/* Open full-width structured columns */}
        <div className="grid grid-cols-1 gap-10 pb-12 border-b border-[#171D30]/10 dark:border-white/12 lg:grid-cols-12">
          {/* Official LOK mark + concise identity */}
          <div className="lg:col-span-4 space-y-4">
            <a
              href="/"
              onClick={(e) => handleSpaLink(e, '/')}
              aria-label="LOK home"
              className="inline-block cursor-pointer"
            >
              <LokBrandLogo size="md" surface="light" />
            </a>
            <p className="max-w-xs text-[13px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              Personal encrypted vault. Everything private is protected on your device before it
              ever syncs.
            </p>
          </div>

          {/* Product / Legal / Support links */}
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8"
          >
            <div className="space-y-1.5 flex flex-col items-start">
              <h3 className={headingClass}>Product</h3>
              <a
                href={isAuthenticated ? '/vault' : '/auth'}
                onClick={(e) => handleSpaLink(e, isAuthenticated ? '/vault' : '/auth')}
                className={linkClass}
              >
                Open vault
              </a>
              <a
                href={isAuthenticated ? '/vault?view=generator' : '/auth'}
                onClick={(e) =>
                  handleSpaLink(e, isAuthenticated ? '/vault?view=generator' : '/auth')
                }
                className={linkClass}
              >
                Password generator
              </a>
              <a
                href="/security"
                onClick={(e) => handleSpaLink(e, '/security')}
                className={linkClass}
              >
                Security
              </a>
            </div>

            <div className="space-y-1.5 flex flex-col items-start">
              <h3 className={headingClass}>Legal</h3>
              <a href="/terms" onClick={(e) => handleSpaLink(e, '/terms')} className={linkClass}>
                Terms of Use
              </a>
              <a
                href="/privacy"
                onClick={(e) => handleSpaLink(e, '/privacy')}
                className={linkClass}
              >
                Privacy Policy
              </a>
              <a
                href="/cookies"
                onClick={(e) => handleSpaLink(e, '/cookies')}
                className={linkClass}
              >
                Cookie Policy
              </a>
              <button type="button" onClick={onOpenCookiePreferences} className={linkClass}>
                Cookie Preferences
              </button>
              <a
                href="/disclaimer"
                onClick={(e) => handleSpaLink(e, '/disclaimer')}
                className={linkClass}
              >
                Disclaimer
              </a>
              <a
                href="/acceptable-use"
                onClick={(e) => handleSpaLink(e, '/acceptable-use')}
                className={linkClass}
              >
                Acceptable Use Policy
              </a>
              <a
                href="/copyright"
                onClick={(e) => handleSpaLink(e, '/copyright')}
                className={linkClass}
              >
                Copyright &amp; IP
              </a>
            </div>

            <div className="col-span-2 sm:col-span-1 space-y-1.5 flex flex-col items-start">
              <h3 className={headingClass}>Support</h3>
              <a href="/help" onClick={(e) => handleSpaLink(e, '/help')} className={linkClass}>
                Help and support
              </a>
              <a
                href="/contact"
                onClick={(e) => handleSpaLink(e, '/contact')}
                className={linkClass}
              >
                Contact
              </a>
              <a
                href="/contact#security-report"
                onClick={(e) => handleSpaLink(e, '/contact#security-report')}
                className={linkClass}
              >
                Report a security vulnerability
              </a>
              <a
                href="mailto:lokvaultsafe@gmail.com"
                className="font-mono text-[12px] text-[#171D30] dark:text-[#F4F4F5] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors pt-0.5"
              >
                lokvaultsafe@gmail.com
              </a>
            </div>
          </nav>
        </div>

        {/* Compact Copyright & Third-Party Trademark Notice */}
        <div className="flex flex-col gap-3 py-6 lg:flex-row lg:items-baseline lg:justify-between">
          <div className="space-y-1 max-w-md">
            <p className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5]">
              © {year} LOK. All rights reserved.
            </p>
            <p className="text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              The original source code, branding, illustrations, visual assets, written content and
              creative design elements owned by LOK are protected under applicable intellectual
              property laws.
            </p>
          </div>
          <p className="max-w-xl text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
            Unauthorized reproduction, redistribution, modification or commercial use is prohibited
            except where permitted by applicable law or relevant licenses. Third-party company names,
            logos, service marks, and trademarks displayed in LOK belong strictly to their respective
            owners and imply no affiliation, endorsement, or ownership.
          </p>
        </div>

        {/* Monumental Full-Width Upright Pure-Black Sans Wordmark */}
        <div className="footer-wordmark-stage w-full pt-2 pb-1 sm:pt-4 select-none overflow-hidden">
          <h2
            aria-label="LOK"
            className="w-full text-center font-sans font-extrabold not-italic text-[#000000] dark:text-[#F4F4F5] text-[40vw] sm:text-[41vw] xl:text-[36.5rem] leading-[0.86] tracking-[-0.045em]"
          >
            <span className="inline-block overflow-hidden align-bottom pb-[0.04em]">
              <span className="footer-cinematic-letter inline-block">L</span>
            </span>
            <span className="inline-block overflow-hidden align-bottom pb-[0.04em]">
              <span className="footer-cinematic-letter inline-block">O</span>
            </span>
            <span className="inline-block overflow-hidden align-bottom pb-[0.04em]">
              <span className="footer-cinematic-letter inline-block">K</span>
            </span>
          </h2>
        </div>
      </div>
    </footer>
  );
};
