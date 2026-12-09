import React, { useEffect, useRef, useState } from 'react';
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
  const anchorRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wordmarkFillRef = useRef<HTMLSpanElement>(null);
  const [canStick, setCanStick] = useState(true);
  const year = new Date().getFullYear();

  useEffect(() => {
    if (typeof window === 'undefined' || !footerRef.current) return;

    const measureStickyFit = () => {
      const footerEl = footerRef.current;
      if (!footerEl) return;
      const fitsViewport = footerEl.offsetHeight <= window.innerHeight - 4;
      setCanStick((prev) => (prev === fitsViewport ? prev : fitsViewport));
    };

    measureStickyFit();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            measureStickyFit();
            ScrollTrigger.refresh();
          })
        : null;

    resizeObserver?.observe(footerRef.current);
    window.addEventListener('resize', measureStickyFit, { passive: true });

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measureStickyFit);
    };
  }, []);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !anchorRef.current ||
      !footerRef.current ||
      !stageRef.current ||
      !wordmarkFillRef.current
    ) {
      return;
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      gsap.set(stageRef.current, { clearProps: 'all' });
      gsap.set(wordmarkFillRef.current, { clipPath: 'inset(0% 0% 0% 0%)' });
      return;
    }

    const ctx = gsap.context(() => {
      const cols = gsap.utils.toArray<HTMLElement>('.footer-parallax-col', footerRef.current);
      const legalBar = footerRef.current?.querySelector<HTMLElement>('.footer-legal-parallax');

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: anchorRef.current,
          start: 'top bottom',
          end: () => {
            const h = footerRef.current?.offsetHeight || 560;
            return `+=${Math.max(h - 8, 280)}`;
          },
          scrub: 0.35,
          invalidateOnRefresh: true,
        },
      });

      // Subtle architectural perspective depth settling smoothly into flat plane
      tl.fromTo(
        stageRef.current,
        {
          rotateX: 5.5,
          scale: 0.955,
          yPercent: 4,
          opacity: 0.9,
        },
        {
          rotateX: 0,
          scale: 1,
          yPercent: 0,
          opacity: 1,
          duration: 0.85,
          ease: 'power2.out',
        },
        0
      );

      // Navigation columns emerge organically via staggered parallax
      if (cols.length) {
        cols.forEach((col, index) => {
          tl.fromTo(
            col,
            {
              y: 26 + index * 9,
              opacity: 0.35,
            },
            {
              y: 0,
              opacity: 1,
              duration: 0.68,
              ease: 'power2.out',
            },
            0.08 + index * 0.04
          );
        });
      }

      if (legalBar) {
        tl.fromTo(
          legalBar,
          {
            y: 20,
            opacity: 0.45,
          },
          {
            y: 0,
            opacity: 1,
            duration: 0.62,
            ease: 'power2.out',
          },
          0.22
        );
      }

      // Monumental LOK wordmark transitions smoothly from thin outline to bottom-to-top solid ink
      tl.fromTo(
        wordmarkFillRef.current,
        {
          clipPath: 'inset(100% 0% 0% 0%)',
        },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 0.78,
          ease: 'power1.inOut',
        },
        0.18
      );
    }, footerRef);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [canStick]);

  const handleSpaLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  const linkClass =
    'text-[12.5px] sm:text-[13px] leading-snug sm:leading-relaxed text-[#171D30]/80 dark:text-[#D4D4D8] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors whitespace-nowrap cursor-pointer text-left';
  const headingClass =
    'text-[10.5px] sm:text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] dark:text-[#A1A1AA] pb-1 sm:pb-2';

  return (
    <>
      <div
        ref={anchorRef}
        aria-hidden="true"
        className="h-0 w-full shrink-0 pointer-events-none select-none"
      />
      <footer
        ref={footerRef}
        data-hidden-footer="true"
        style={{ perspective: '1400px' }}
        className={`${
          canStick ? 'sticky bottom-0' : 'relative'
        } z-10 w-full bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5] border-t border-[#171D30]/10 dark:border-white/12 overflow-hidden`}
      >
        <div
          ref={stageRef}
          className="footer-depth-stage origin-bottom will-change-transform mx-auto w-full max-w-[1440px] px-5 pt-7 pb-2 sm:px-8 sm:pt-10 lg:px-10"
        >
          {/* Open full-width structured columns */}
          <div className="grid grid-cols-1 gap-5 pb-5 border-b border-[#171D30]/10 dark:border-white/12 sm:gap-8 sm:pb-7 lg:grid-cols-12">
            {/* Official LOK mark + concise identity */}
            <div className="footer-parallax-col lg:col-span-4 space-y-2.5 sm:space-y-3.5 will-change-transform">
              <a
                href="/"
                onClick={(e) => handleSpaLink(e, '/')}
                aria-label="LOK home"
                className="inline-block cursor-pointer"
              >
                <LokBrandLogo size="md" surface="light" />
              </a>
              <p className="max-w-xs text-[12.5px] sm:text-[13px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                Personal encrypted vault. Everything private is protected on your device before it
                ever syncs.
              </p>
            </div>

            {/* Product / Legal / Support links */}
            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 sm:gap-8 lg:col-span-8"
            >
              <div className="footer-parallax-col space-y-1 sm:space-y-1.5 flex flex-col items-start will-change-transform">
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

              <div className="footer-parallax-col space-y-1 sm:space-y-1.5 flex flex-col items-start will-change-transform">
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

              <div className="footer-parallax-col col-span-2 sm:col-span-1 space-y-1 sm:space-y-1.5 flex flex-col items-start will-change-transform">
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
          <div className="footer-legal-parallax flex flex-col gap-2 py-3.5 sm:py-4 lg:flex-row lg:items-baseline lg:justify-between will-change-transform">
            <div className="space-y-0.5 max-w-md">
              <p className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5]">
                © {year} LOK. All rights reserved.
              </p>
              <p className="text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                The original source code, branding, illustrations, visual assets, written content
                and creative design elements owned by LOK are protected under applicable intellectual
                property laws.
              </p>
            </div>
            <p className="max-w-xl text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
              Unauthorized reproduction, redistribution, modification or commercial use is
              prohibited except where permitted by applicable law or relevant licenses. Third-party
              company names, logos, service marks, and trademarks displayed in LOK belong strictly
              to their respective owners and imply no affiliation, endorsement, or ownership.
            </p>
          </div>

          {/* Monumental Full-Width Upright Wordmark: Seamless Outline -> Bottom-to-Top Solid Ink Fill */}
          <div className="footer-wordmark-stage relative w-full pt-1 pb-0.5 sm:pt-2 select-none overflow-hidden">
            <h2 aria-label="LOK" className="relative w-full">
              <span className="sr-only">LOK</span>
              <svg
                viewBox="0 0 1000 358"
                aria-hidden="true"
                className="block w-full h-auto lok-wordmark-outline overflow-visible"
              >
                <text
                  x="500"
                  y="338"
                  textAnchor="middle"
                  vectorEffect="non-scaling-stroke"
                  className="lok-wordmark-outline-text font-sans font-extrabold"
                  fontSize="455"
                  letterSpacing="-20"
                >
                  LOK
                </text>
              </svg>
              <span
                ref={wordmarkFillRef}
                aria-hidden="true"
                className="lok-wordmark-fill pointer-events-none absolute inset-0 block w-full text-[#000000] dark:text-[#FFFFFF]"
              >
                <svg
                  viewBox="0 0 1000 358"
                  aria-hidden="true"
                  className="block w-full h-auto overflow-visible"
                >
                  <text
                    x="500"
                    y="338"
                    textAnchor="middle"
                    fill="currentColor"
                    className="font-sans font-extrabold"
                    fontSize="455"
                    letterSpacing="-20"
                  >
                    LOK
                  </text>
                </svg>
              </span>
            </h2>
          </div>
        </div>
      </footer>
    </>
  );
};
