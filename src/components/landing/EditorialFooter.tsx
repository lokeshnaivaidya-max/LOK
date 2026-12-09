import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { computeHiddenFooterFrame } from './hiddenFooterMotion';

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
  const navRef = useRef<HTMLElement>(null);
  const brandColRef = useRef<HTMLDivElement>(null);
  const legalBarRef = useRef<HTMLDivElement>(null);
  const wordmarkStageRef = useRef<HTMLDivElement>(null);
  const outlineTextRef = useRef<SVGTextElement>(null);
  const clipRectRef = useRef<SVGRectElement>(null);

  const [canStick, setCanStick] = useState(true);
  const rawClipId = useId();
  const clipId = `lok-footer-ink-${rawClipId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
      !clipRectRef.current
    ) {
      return;
    }

    const measureGlyphVerticalBounds = () => {
      try {
        const bbox = outlineTextRef.current?.getBBox();
        if (bbox && bbox.height > 20) {
          const top = bbox.y - 4;
          const bottom = bbox.y + bbox.height + 4;
          return { top, bottom, span: bottom - top };
        }
      } catch {
        // Fallback when SVG bounding box is not measurable yet
      }
      return { top: 0, bottom: 320, span: 320 };
    };

    const applyFrame = (rawProgress: number) => {
      const frame = computeHiddenFooterFrame(rawProgress);
      const stageEl = stageRef.current;
      const navEl = navRef.current;
      const brandEl = brandColRef.current;
      const legalEl = legalBarRef.current;
      const wordmarkEl = wordmarkStageRef.current;
      const rectEl = clipRectRef.current;

      if (stageEl) {
        stageEl.style.transformOrigin = '50% 100%';
        stageEl.style.transform = `perspective(1100px) translate3d(0, ${frame.footerOffset.toFixed(
          3
        )}px, 0) rotateX(${frame.rotation.toFixed(3)}deg) scale(${frame.scale.toFixed(5)})`;
      }

      if (navEl) {
        navEl.style.transform = `translate3d(0, ${frame.navigationOffset.toFixed(3)}px, 0)`;
      }

      if (brandEl) {
        brandEl.style.transform = `translate3d(0, ${(frame.navigationOffset * 0.85).toFixed(
          3
        )}px, 0)`;
      }

      if (legalEl) {
        legalEl.style.transform = `translate3d(0, ${(frame.navigationOffset * 0.65).toFixed(
          3
        )}px, 0)`;
      }

      if (wordmarkEl) {
        wordmarkEl.style.transform = `translate3d(0, ${frame.wordmarkOffset.toFixed(3)}px, 0)`;
      }

      if (rectEl) {
        const { bottom, span } = measureGlyphVerticalBounds();
        const fillHeight = span * frame.ink;
        const fillY = bottom - fillHeight;
        rectEl.setAttribute('y', fillY.toFixed(2));
        rectEl.setAttribute('height', Math.max(0, fillHeight).toFixed(2));
      }
    };

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      applyFrame(1);
      return;
    }

    let triggerInstance: ScrollTrigger | null = null;
    const ctx = gsap.context(() => {
      triggerInstance = ScrollTrigger.create({
        trigger: anchorRef.current,
        start: 'top bottom',
        end: () => {
          const h = footerRef.current?.offsetHeight || 520;
          return `+=${Math.max(h - 2, 240)}`;
        },
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => applyFrame(self.progress),
        onRefresh: (self) => applyFrame(self.progress),
      });

      applyFrame(triggerInstance.progress);
    }, footerRef);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      if (triggerInstance) {
        applyFrame(triggerInstance.progress);
      }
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
    'text-[10.5px] sm:text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] dark:text-[#A1A1AA] pb-1 sm:pb-1.5';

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
        className={`${
          canStick ? 'sticky bottom-0' : 'relative'
        } z-10 w-full bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5] border-t border-[#171D30]/10 dark:border-white/12 overflow-hidden`}
      >
        <div
          ref={stageRef}
          className="footer-depth-stage origin-bottom will-change-transform mx-auto w-full max-w-[1440px] px-5 pt-6 pb-2 sm:px-8 sm:pt-8 lg:px-10"
        >
          {/* Open full-width structured columns */}
          <div className="grid grid-cols-1 gap-4 pb-4 border-b border-[#171D30]/10 dark:border-white/12 sm:gap-7 sm:pb-6 lg:grid-cols-12">
            {/* Official LOK mark + concise identity */}
            <div
              ref={brandColRef}
              className="footer-brand-parallax lg:col-span-4 space-y-2 sm:space-y-3 will-change-transform"
            >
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
              ref={navRef}
              aria-label="Footer navigation"
              className="footer-nav-parallax grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 sm:gap-8 lg:col-span-8 will-change-transform"
            >
              <div className="space-y-1 flex flex-col items-start">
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

              <div className="space-y-1 flex flex-col items-start">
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

              <div className="col-span-2 sm:col-span-1 space-y-1 flex flex-col items-start">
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
          <div
            ref={legalBarRef}
            className="footer-legal-parallax flex flex-col gap-1.5 py-3 sm:py-3.5 lg:flex-row lg:items-baseline lg:justify-between will-change-transform"
          >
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

          {/* Monumental Full-Width Upright Wordmark: Single-SVG Outline + Aligned Clipping Rectangle Fill */}
          <div
            ref={wordmarkStageRef}
            className="footer-wordmark-stage relative w-full pt-0.5 pb-0.5 sm:pt-1 select-none overflow-hidden will-change-transform"
          >
            <h2 aria-label="LOK" className="relative w-full">
              <span className="sr-only">LOK</span>
              <svg
                viewBox="0 -10 1120 332"
                aria-hidden="true"
                className="block w-full h-auto overflow-visible"
              >
                <defs>
                  <clipPath id={clipId}>
                    <rect ref={clipRectRef} x="-80" y="-12" width="1280" height="340" />
                  </clipPath>
                </defs>
                <text
                  ref={outlineTextRef}
                  x="560"
                  y="302"
                  textAnchor="middle"
                  vectorEffect="non-scaling-stroke"
                  className="lok-wordmark-outline-text font-sans font-extrabold"
                  fontSize="415"
                  letterSpacing="-18"
                >
                  LOK
                </text>
                <g clipPath={`url(#${clipId})`}>
                  <text
                    x="560"
                    y="302"
                    textAnchor="middle"
                    vectorEffect="non-scaling-stroke"
                    className="lok-wordmark-solid-text font-sans font-extrabold"
                    fontSize="415"
                    letterSpacing="-18"
                  >
                    LOK
                  </text>
                </g>
              </svg>
            </h2>
          </div>
        </div>
      </footer>
    </>
  );
};
