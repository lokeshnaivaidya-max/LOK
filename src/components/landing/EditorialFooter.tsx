import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LokBrandLogo } from '../branding/LokBrandMark';
import {
  computeStandaloneFooterFrame,
  type HiddenFooterFrame,
} from './hiddenFooterMotion';

gsap.registerPlugin(ScrollTrigger);

export interface EditorialFooterDomHandles {
  stage: HTMLDivElement | null;
  nav: HTMLElement | null;
  brand: HTMLDivElement | null;
  legal: HTMLDivElement | null;
  wordmarkStage: HTMLDivElement | null;
  outlineText: SVGTextElement | null;
  clipRect: SVGRectElement | null;
}

export const applyFooterVisualFrame = (
  handles: EditorialFooterDomHandles,
  frame: HiddenFooterFrame
) => {
  const { stage, nav, brand, legal, wordmarkStage, outlineText, clipRect } = handles;

  if (stage) {
    stage.style.transformOrigin = '50% 100%';
    stage.style.transform = `perspective(1100px) translate3d(0, ${frame.footerOffset.toFixed(
      3
    )}px, 0) rotateX(${frame.rotation.toFixed(3)}deg) scale(${frame.scale.toFixed(5)})`;
  }

  if (nav) {
    nav.style.transform = `translate3d(0, ${frame.navigationOffset.toFixed(3)}px, 0)`;
  }

  if (brand) {
    brand.style.transform = `translate3d(0, ${(frame.navigationOffset * 0.85).toFixed(
      3
    )}px, 0)`;
  }

  if (legal) {
    legal.style.transform = `translate3d(0, ${(frame.navigationOffset * 0.65).toFixed(
      3
    )}px, 0)`;
  }

  if (wordmarkStage) {
    wordmarkStage.style.transform = `translate3d(0, ${frame.wordmarkOffset.toFixed(3)}px, 0)`;
  }

  if (clipRect) {
    let top = -8;
    let bottom = 320;
    try {
      const bbox = outlineText?.getBBox();
      if (bbox && bbox.height > 20) {
        top = bbox.y - 4;
        bottom = bbox.y + bbox.height + 4;
      }
    } catch {
      // Fallback bounds when SVG is not measurable yet
    }
    const span = bottom - top;
    const fillHeight = span * frame.ink;
    const fillY = bottom - fillHeight;
    clipRect.setAttribute('y', fillY.toFixed(2));
    clipRect.setAttribute('height', Math.max(0, fillHeight).toFixed(2));
  }
};

interface EditorialFooterProps {
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated?: boolean;
  /** When used inside HiddenFooterScene, the parent scene drives scroll progress across all 5 phases. */
  sceneControlled?: boolean;
  handlesRef?: React.MutableRefObject<EditorialFooterDomHandles | null>;
}

export const EditorialFooter: React.FC<EditorialFooterProps> = ({
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated = false,
  sceneControlled = false,
  handlesRef,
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

  // Expose DOM handles to HiddenFooterScene when sceneControlled
  useEffect(() => {
    if (!handlesRef) return;
    handlesRef.current = {
      stage: stageRef.current,
      nav: navRef.current,
      brand: brandColRef.current,
      legal: legalBarRef.current,
      wordmarkStage: wordmarkStageRef.current,
      outlineText: outlineTextRef.current,
      clipRect: clipRectRef.current,
    };
    return () => {
      if (handlesRef) handlesRef.current = null;
    };
  }, [handlesRef]);

  useEffect(() => {
    if (sceneControlled || typeof window === 'undefined' || !footerRef.current) return;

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
  }, [sceneControlled]);

  useEffect(() => {
    if (
      sceneControlled ||
      typeof window === 'undefined' ||
      !anchorRef.current ||
      !footerRef.current ||
      !stageRef.current ||
      !clipRectRef.current
    ) {
      return;
    }

    const currentHandles = (): EditorialFooterDomHandles => ({
      stage: stageRef.current,
      nav: navRef.current,
      brand: brandColRef.current,
      legal: legalBarRef.current,
      wordmarkStage: wordmarkStageRef.current,
      outlineText: outlineTextRef.current,
      clipRect: clipRectRef.current,
    });

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      applyFooterVisualFrame(currentHandles(), computeStandaloneFooterFrame(1));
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
        onUpdate: (self) =>
          applyFooterVisualFrame(currentHandles(), computeStandaloneFooterFrame(self.progress)),
        onRefresh: (self) =>
          applyFooterVisualFrame(currentHandles(), computeStandaloneFooterFrame(self.progress)),
      });

      applyFooterVisualFrame(
        currentHandles(),
        computeStandaloneFooterFrame(triggerInstance.progress)
      );
    }, footerRef);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      if (triggerInstance) {
        applyFooterVisualFrame(
          currentHandles(),
          computeStandaloneFooterFrame(triggerInstance.progress)
        );
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [sceneControlled, canStick]);

  const handleSpaLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  const linkClass =
    'text-[12.5px] sm:text-[13px] leading-snug sm:leading-relaxed text-[#171D30]/85 dark:text-[#D4D4D8] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors whitespace-nowrap cursor-pointer text-left';
  const headingClass =
    'text-[10.5px] sm:text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] dark:text-[#A1A1AA] pb-1 sm:pb-1.5';

  return (
    <>
      {!sceneControlled && (
        <div
          ref={anchorRef}
          aria-hidden="true"
          className="h-0 w-full shrink-0 pointer-events-none select-none"
        />
      )}
      <footer
        ref={footerRef}
        data-hidden-footer="true"
        className={`${
          sceneControlled
            ? 'relative h-full w-full flex flex-col justify-between'
            : `${canStick ? 'sticky bottom-0' : 'relative'} z-10 w-full`
        } bg-[linear-gradient(180deg,#E6EBFF_0%,#F6F7FA_36%,#F6F7FA_100%)] dark:bg-[linear-gradient(180deg,#121624_0%,#060606_40%,#060606_100%)] text-[#171D30] dark:text-[#F4F4F5] border-t border-[#171D30]/12 dark:border-white/12 overflow-hidden`}
      >
        <div
          ref={stageRef}
          className={`footer-depth-stage origin-bottom will-change-transform mx-auto w-full max-w-[1440px] px-5 pt-6 sm:px-8 sm:pt-6 lg:px-10 ${
            sceneControlled ? 'pb-2 h-full flex flex-col justify-between' : 'pb-4 sm:pb-2'
          }`}
        >
          <div>
            {/* Open full-width structured columns */}
            <div className="grid grid-cols-1 gap-4 pb-4 border-b border-[#171D30]/12 dark:border-white/12 sm:gap-6 sm:pb-4 lg:grid-cols-12">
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
              className="footer-legal-parallax flex flex-col gap-1.5 py-3 sm:py-2.5 lg:flex-row lg:items-baseline lg:justify-between will-change-transform"
            >
              <div className="space-y-0.5 max-w-md">
                <p className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5]">
                  © {year} LOK. All rights reserved.
                </p>
                <p className="text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                  The original source code, branding, illustrations, visual assets, written content
                  and creative design elements owned by LOK are protected under applicable
                  intellectual property laws.
                </p>
              </div>
              <p className="max-w-xl text-[11px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                Unauthorized reproduction, redistribution, modification or commercial use is
                prohibited except where permitted by applicable law or relevant licenses.
                Third-party company names, logos, service marks, and trademarks displayed in LOK
                belong strictly to their respective owners and imply no affiliation, endorsement, or
                ownership.
              </p>
            </div>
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
