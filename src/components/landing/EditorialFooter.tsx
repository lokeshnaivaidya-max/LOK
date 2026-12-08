import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LokBrandLogo } from '../branding/LokLogo';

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

  const linkClass =
    'text-[13px] leading-relaxed text-[#171D30]/80 hover:text-[#304DA8] transition-colors whitespace-nowrap cursor-pointer text-left';
  const headingClass =
    'text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] pb-2';

  return (
    <footer
      ref={footerRef}
      className="relative w-full bg-[#F6F7FA] text-[#171D30] border-t border-[#171D30]/10 overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1440px] px-5 pt-14 pb-4 sm:px-8 lg:px-10">
        {/* Open full-width structured columns */}
        <div className="grid grid-cols-1 gap-10 pb-12 border-b border-[#171D30]/10 lg:grid-cols-12">
          {/* Official LOK mark + concise identity */}
          <div className="lg:col-span-4 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              aria-label="LOK home"
              className="inline-block cursor-pointer"
            >
              <LokBrandLogo size="md" surface="light" />
            </button>
            <p className="max-w-xs text-[13px] leading-relaxed text-[#5E657A]">
              Personal zero-knowledge password manager. Encrypted inside your browser before
              ciphertext reaches the cloud.
            </p>
          </div>

          {/* Product / Legal / Support links */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div className="space-y-1.5 flex flex-col items-start">
              <h3 className={headingClass}>Product</h3>
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
                className={linkClass}
              >
                Open vault
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isAuthenticated ? '/vault?view=generator' : '/auth')}
                className={linkClass}
              >
                Password generator
              </button>
              <button type="button" onClick={() => onNavigate('/security')} className={linkClass}>
                Security
              </button>
            </div>

            <div className="space-y-1.5 flex flex-col items-start">
              <h3 className={headingClass}>Legal</h3>
              <button type="button" onClick={() => onNavigate('/terms')} className={linkClass}>
                Terms of Use
              </button>
              <button type="button" onClick={() => onNavigate('/privacy')} className={linkClass}>
                Privacy Policy
              </button>
              <button type="button" onClick={() => onNavigate('/cookies')} className={linkClass}>
                Cookie Policy
              </button>
              <button type="button" onClick={onOpenCookiePreferences} className={linkClass}>
                Cookie Preferences
              </button>
              <button type="button" onClick={() => onNavigate('/disclaimer')} className={linkClass}>
                Disclaimer
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/acceptable-use')}
                className={linkClass}
              >
                Acceptable Use Policy
              </button>
            </div>

            <div className="col-span-2 sm:col-span-1 space-y-1.5 flex flex-col items-start">
              <h3 className={headingClass}>Support</h3>
              <button
                type="button"
                onClick={() => onNavigate('/contact#help')}
                className={linkClass}
              >
                Help and support
              </button>
              <button type="button" onClick={() => onNavigate('/contact')} className={linkClass}>
                Contact
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact#security-report')}
                className={linkClass}
              >
                Report a security vulnerability
              </button>
              <a
                href="mailto:lokvaultsafe@gmail.com"
                className="font-mono text-[12px] text-[#171D30] hover:text-[#304DA8] transition-colors pt-0.5"
              >
                lokvaultsafe@gmail.com
              </a>
            </div>
          </div>
        </div>

        {/* Compact Copyright & Third-Party Trademark Notice */}
        <div className="flex flex-col gap-3 py-6 lg:flex-row lg:items-baseline lg:justify-between">
          <p className="text-xs font-medium text-[#171D30] shrink-0">
            © {year} LOK. All rights reserved.
          </p>
          <p className="max-w-3xl text-[11px] leading-relaxed text-[#5E657A]">
            Third-party company names, logos, service marks, and trademarks displayed in LOK belong
            strictly to their respective owners and are used solely to identify the corresponding
            services. Inclusion does not imply any affiliation, sponsorship, endorsement, or
            ownership.
          </p>
        </div>

        {/* Monumental Full-Width Upright Pure-Black Sans Wordmark */}
        <div className="footer-wordmark-stage w-full pt-2 pb-1 sm:pt-4 select-none overflow-hidden">
          <h2
            aria-label="LOK"
            className="w-full text-center font-sans font-extrabold not-italic text-[#000000] text-[40vw] sm:text-[41vw] xl:text-[36.5rem] leading-[0.86] tracking-[-0.045em]"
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
