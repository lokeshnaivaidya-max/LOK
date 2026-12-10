import React, { useEffect, useId, useRef, useState } from 'react';
import { LokBrandLogo } from '../branding/LokBrandMark';
import {
  clamp,
  computeHiddenFooterFrame,
  computeStandaloneFooterFrame,
  type HiddenFooterFrame,
} from './hiddenFooterMotion';

export interface EditorialFooterDomHandles {
  stage: HTMLDivElement | null;
  nav: HTMLElement | null;
  brand: HTMLDivElement | null;
  legal: HTMLDivElement | null;
  wordmarkStage: HTMLDivElement | null;
  outlinePath: SVGGraphicsElement | null;
  clipRect: SVGRectElement | null;
}

export const applyFooterVisualFrame = (
  handles: EditorialFooterDomHandles,
  frame: HiddenFooterFrame
) => {
  const { stage, nav, brand, legal, wordmarkStage, outlinePath, clipRect } = handles;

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
    brand.style.transform = `translate3d(0, ${(frame.navigationOffset * 0.78).toFixed(
      3
    )}px, 0)`;
  }

  if (legal) {
    legal.style.transform = `translate3d(0, ${(frame.navigationOffset * 0.48).toFixed(
      3
    )}px, 0)`;
  }

  if (wordmarkStage) {
    wordmarkStage.style.transform = `translate3d(0, ${frame.wordmarkOffset.toFixed(3)}px, 0)`;
  }

  if (clipRect) {
    let top = 6;
    let bottom = 234;
    try {
      const bbox = outlinePath?.getBBox();
      if (bbox && bbox.height > 20) {
        top = bbox.y - 3;
        bottom = bbox.y + bbox.height + 3;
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
  foregroundRef?: React.RefObject<HTMLDivElement | null>;
}

export const EditorialFooter: React.FC<EditorialFooterProps> = ({
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated = false,
  foregroundRef,
}) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const brandColRef = useRef<HTMLDivElement>(null);
  const legalBarRef = useRef<HTMLDivElement>(null);
  const wordmarkStageRef = useRef<HTMLDivElement>(null);
  const outlinePathRef = useRef<SVGPathElement>(null);
  const clipRectRef = useRef<SVGRectElement>(null);
  const progressRef = useRef(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canStick, setCanStick] = useState(true);
  const rawClipId = useId();
  const clipId = `lok-footer-ink-${rawClipId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const year = new Date().getFullYear();

  useEffect(() => {
    if (typeof window === 'undefined' || !footerRef.current) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const evaluateFit = () => {
      const reduce = mediaQuery.matches;
      setReducedMotion((prev) => (prev === reduce ? prev : reduce));

      const footerEl = footerRef.current;
      if (footerEl) {
        const fitsViewport = footerEl.offsetHeight <= window.innerHeight - 8;
        setCanStick((prev) => (prev === fitsViewport ? prev : fitsViewport));
      }
    };

    evaluateFit();
    mediaQuery.addEventListener?.('change', evaluateFit);
    window.addEventListener('resize', evaluateFit, { passive: true });
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(evaluateFit) : null;
    resizeObserver?.observe(footerRef.current);

    return () => {
      mediaQuery.removeEventListener?.('change', evaluateFit);
      window.removeEventListener('resize', evaluateFit);
      resizeObserver?.disconnect();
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

    const currentHandles = (): EditorialFooterDomHandles => ({
      stage: stageRef.current,
      nav: navRef.current,
      brand: brandColRef.current,
      legal: legalBarRef.current,
      wordmarkStage: wordmarkStageRef.current,
      outlinePath: outlinePathRef.current,
      clipRect: clipRectRef.current,
    });

    if (reducedMotion) {
      progressRef.current = 1;
      footerRef.current.dataset.footerProgress = '1.000';
      footerRef.current.dataset.footerInk = '1.000';
      footerRef.current.style.pointerEvents = 'auto';
      if (foregroundRef?.current) {
        foregroundRef.current.style.transform = 'none';
      }
      applyFooterVisualFrame(currentHandles(), computeHiddenFooterFrame(1));
      return;
    }

    let rafId = 0;

    const syncFrameFromScroll = () => {
      rafId = 0;
      const anchorEl = anchorRef.current;
      const footerEl = footerRef.current;
      if (!anchorEl || !footerEl) return;

      const footerHeight = Math.max(1, footerEl.offsetHeight);
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      let rawProgress = 1;

      if (scrollable > 4) {
        const anchorTop = anchorEl.getBoundingClientRect().top;
        rawProgress = clamp((window.innerHeight - anchorTop) / footerHeight);
      }

      const isForegroundScene = Boolean(foregroundRef?.current) && canStick;
      const frame = isForegroundScene
        ? computeHiddenFooterFrame(rawProgress)
        : computeStandaloneFooterFrame(rawProgress);

      progressRef.current = frame.progress;
      footerEl.dataset.footerProgress = frame.progress.toFixed(3);
      footerEl.dataset.footerInk = frame.ink.toFixed(3);
      footerEl.style.pointerEvents =
        !canStick || frame.progress > 0.08 ? 'auto' : 'none';

      const foreground = foregroundRef?.current;
      if (foreground) {
        if (canStick) {
          // Keeps foreground bottom flush above the revealed footer without any vertical gap:
          // anchorTop already decreases by progress * footerHeight, so translating by
          // -(revealProgress - progress) * footerHeight moves visualBottom to V - footerHeight * revealProgress
          // and smoothly relaxes back to 0px at maxScroll.
          const liftPx = -footerHeight * Math.max(0, frame.revealProgress - frame.progress);
          foreground.style.transform = `translate3d(0, ${liftPx.toFixed(2)}px, 0)`;
        } else {
          foreground.style.transform = 'none';
        }
      }

      applyFooterVisualFrame(currentHandles(), frame);
    };

    const scheduleSync = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncFrameFromScroll);
      }
    };

    syncFrameFromScroll();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleSync) : null;
    resizeObserver?.observe(footerRef.current);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      resizeObserver?.disconnect();
    };
  }, [reducedMotion, canStick, foregroundRef]);

  const handleFooterFocusCapture = () => {
    if (reducedMotion || !canStick || typeof window === 'undefined') return;
    if (progressRef.current < 0.85) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: maxScroll, behavior: 'smooth' });
    }
  };

  const handleSpaLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  const linkClass =
    'text-[12px] leading-[1.35] text-[#171D30]/85 dark:text-[#D4D4D8] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors whitespace-nowrap cursor-pointer text-left';
  const headingClass =
    'text-[10px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] dark:text-[#A1A1AA] pb-1';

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
        onFocusCapture={handleFooterFocusCapture}
        className={`${
          !reducedMotion && canStick ? 'sticky bottom-0' : 'relative'
        } z-10 w-full bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5] border-t border-[#171D30]/12 dark:border-white/12 overflow-hidden`}
      >
        <div
          ref={stageRef}
          className="footer-depth-stage origin-bottom will-change-transform mx-auto w-full max-w-7xl px-5 pt-2.5 pb-1 sm:px-8 sm:pt-2.5 sm:pb-1.5 lg:px-10"
        >
          {/* Compact Top Brand & Navigation Columns */}
          <div className="grid grid-cols-1 gap-2.5 pb-2 border-b border-[#171D30]/12 dark:border-white/12 sm:gap-4 sm:pb-2 lg:grid-cols-12">
            <div
              ref={brandColRef}
              className="footer-brand-parallax lg:col-span-4 space-y-1.5 will-change-transform"
            >
              <a
                href="/"
                onClick={(e) => handleSpaLink(e, '/')}
                aria-label="LOK home"
                className="inline-block cursor-pointer"
              >
                <LokBrandLogo size="sm" surface="light" />
              </a>
              <p className="max-w-xs text-[12px] leading-snug text-[#5E657A] dark:text-[#A1A1AA]">
                Personal encrypted vault. Everything private is protected on your device before it
                ever syncs.
              </p>
            </div>

            <nav
              ref={navRef}
              aria-label="Footer navigation"
              className="footer-nav-parallax grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-12 sm:gap-x-6 lg:col-span-8 will-change-transform"
            >
              <div className="sm:col-span-3 space-y-0.5 flex flex-col items-start">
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

              <div className="sm:col-span-5 space-y-0.5 flex flex-col items-start">
                <h3 className={headingClass}>Legal</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-0.5">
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
              </div>

              <div className="col-span-2 sm:col-span-4 space-y-0.5 flex flex-col items-start">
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
                  className="font-mono text-[11.5px] text-[#171D30] dark:text-[#F4F4F5] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors pt-0.5"
                >
                  lokvaultsafe@gmail.com
                </a>
              </div>
            </nav>
          </div>

          {/* Compact Copyright & Third-Party Trademark Notice */}
          <div
            ref={legalBarRef}
            className="footer-legal-parallax flex flex-col gap-1 py-1 lg:flex-row lg:items-baseline lg:justify-between will-change-transform"
          >
            <div className="space-y-0.5 max-w-md">
              <p className="text-[11.5px] font-medium text-[#171D30] dark:text-[#F4F4F5]">
                © {year} LOK. All rights reserved.
              </p>
              <p className="text-[10.5px] leading-snug text-[#5E657A] dark:text-[#A1A1AA]">
                The original source code, branding, illustrations, visual assets, written content
                and creative design elements owned by LOK are protected under applicable
                intellectual property laws.
              </p>
            </div>
            <p className="max-w-xl text-[10.5px] leading-snug text-[#5E657A] dark:text-[#A1A1AA]">
              Unauthorized reproduction, redistribution, modification or commercial use is
              prohibited except where permitted by applicable law or relevant licenses. Third-party
              company names, logos, service marks, and trademarks displayed in LOK belong strictly
              to their respective owners and imply no affiliation, endorsement, or ownership.
            </p>
          </div>

          {/* Cohesive Extra-Bold Upright Sans-Serif LOK Wordmark: Thin Outline -> Bottom-to-Top Solid Ink */}
          <div
            ref={wordmarkStageRef}
            className="footer-wordmark-stage relative w-full pt-1 select-none will-change-transform"
          >
            <h2 aria-label="LOK" className="relative w-full">
              <span className="sr-only">LOK</span>
              <svg
                viewBox="0 0 1036 240"
                aria-hidden="true"
                className="block w-full h-auto overflow-visible"
              >
                <defs>
                  <clipPath id={clipId}>
                    <rect ref={clipRectRef} x="0" y="240" width="1036" height="0" />
                  </clipPath>
                </defs>
                <path
                  ref={outlinePathRef}
                  d="M 36 10 H 94 V 180 H 296 V 230 H 36 Z M 488 8 C 588 8 648 52 648 120 C 648 188 588 232 488 232 C 388 232 328 188 328 120 C 328 52 388 8 488 8 Z M 488 58 C 426 58 386 84 386 120 C 386 156 426 182 488 182 C 550 182 590 156 590 120 C 590 84 550 58 488 58 Z M 680 10 H 738 V 108 L 894 10 H 990 L 834 108 L 1000 230 H 908 L 780 136 L 738 164 V 230 H 680 Z"
                  fillRule="evenodd"
                  vectorEffect="non-scaling-stroke"
                  className="lok-wordmark-outline-text"
                />
                <g clipPath={`url(#${clipId})`}>
                  <path
                    d="M 36 10 H 94 V 180 H 296 V 230 H 36 Z M 488 8 C 588 8 648 52 648 120 C 648 188 588 232 488 232 C 388 232 328 188 328 120 C 328 52 388 8 488 8 Z M 488 58 C 426 58 386 84 386 120 C 386 156 426 182 488 182 C 550 182 590 156 590 120 C 590 84 550 58 488 58 Z M 680 10 H 738 V 108 L 894 10 H 990 L 834 108 L 1000 230 H 908 L 780 136 L 738 164 V 230 H 680 Z"
                    fillRule="evenodd"
                    vectorEffect="non-scaling-stroke"
                    className="lok-wordmark-solid-text"
                  />
                </g>
              </svg>
            </h2>
          </div>
        </div>
      </footer>
    </>
  );
};
