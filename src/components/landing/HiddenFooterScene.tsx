import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  applyFooterVisualFrame,
  EditorialFooter,
  type EditorialFooterDomHandles,
} from './EditorialFooter';
import { computeHiddenFooterFrame } from './hiddenFooterMotion';

gsap.registerPlugin(ScrollTrigger);

interface HiddenFooterSceneProps {
  foreground: React.ReactNode;
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated: boolean;
}

export const HiddenFooterScene: React.FC<HiddenFooterSceneProps> = ({
  foreground,
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const foregroundRef = useRef<HTMLDivElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const footerHandlesRef = useRef<EditorialFooterDomHandles | null>(null);
  const progressRef = useRef(0);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [compactViewport, setCompactViewport] = useState(false);

  const useStaticFallback = reducedMotion;
  const useFlowFallback = reducedMotion || compactViewport;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const evaluateSceneFit = () => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const narrowOrShort = window.innerWidth < 768 || window.innerHeight < 640;

      setReducedMotion((prev) => (prev === reduce ? prev : reduce));
      setCompactViewport((prev) => (prev === narrowOrShort ? prev : narrowOrShort));
    };

    evaluateSceneFit();
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMediaChange = () => evaluateSceneFit();
    mediaQuery.addEventListener?.('change', handleMediaChange);
    window.addEventListener('resize', evaluateSceneFit, { passive: true });

    return () => {
      mediaQuery.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('resize', evaluateSceneFit);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applySceneProgress = (rawProgress: number) => {
      const frame = computeHiddenFooterFrame(rawProgress);
      progressRef.current = frame.progress;

      if (foregroundRef.current) {
        foregroundRef.current.style.transform = `translate3d(0, ${frame.foregroundTranslatePercent.toFixed(
          3
        )}%, 0)`;
        foregroundRef.current.style.pointerEvents =
          frame.curtainProgress >= 0.94 ? 'none' : 'auto';
      }

      if (backgroundRef.current) {
        backgroundRef.current.style.pointerEvents =
          frame.curtainProgress >= 0.35 ? 'auto' : 'none';
      }

      if (footerHandlesRef.current) {
        applyFooterVisualFrame(footerHandlesRef.current, frame);
      }
    };

    if (useStaticFallback) {
      if (foregroundRef.current) {
        foregroundRef.current.style.transform = 'none';
        foregroundRef.current.style.pointerEvents = 'auto';
      }
      if (backgroundRef.current) {
        backgroundRef.current.style.pointerEvents = 'auto';
      }
      if (footerHandlesRef.current) {
        applyFooterVisualFrame(footerHandlesRef.current, computeHiddenFooterFrame(1));
      }
      return;
    }

    if (useFlowFallback) {
      if (foregroundRef.current) {
        foregroundRef.current.style.transform = 'none';
        foregroundRef.current.style.pointerEvents = 'auto';
      }
      if (backgroundRef.current) {
        backgroundRef.current.style.pointerEvents = 'auto';
      }
      return;
    }

    if (!trackRef.current || !foregroundRef.current) return;

    let triggerInstance: ScrollTrigger | null = null;
    const ctx = gsap.context(() => {
      triggerInstance = ScrollTrigger.create({
        trigger: trackRef.current,
        start: 'top 12%',
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => applySceneProgress(self.progress),
        onRefresh: (self) => applySceneProgress(self.progress),
      });

      applySceneProgress(triggerInstance.progress);
    }, trackRef);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      if (triggerInstance) {
        applySceneProgress(triggerInstance.progress);
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [useStaticFallback, useFlowFallback]);

  const handleFooterFocusCapture = () => {
    if (useFlowFallback || typeof window === 'undefined') return;
    if (progressRef.current < 0.72) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: maxScroll, behavior: 'smooth' });
    }
  };

  if (useFlowFallback) {
    return (
      <div className="relative w-full">
        <div ref={foregroundRef} className="relative z-20 w-full">
          {foreground}
        </div>
        {useStaticFallback ? (
          <div ref={backgroundRef} className="relative z-10 w-full">
            <EditorialFooter
              onNavigate={onNavigate}
              onOpenCookiePreferences={onOpenCookiePreferences}
              isAuthenticated={isAuthenticated}
              sceneControlled
              handlesRef={footerHandlesRef}
            />
          </div>
        ) : (
          <EditorialFooter
            onNavigate={onNavigate}
            onOpenCookiePreferences={onOpenCookiePreferences}
            isAuthenticated={isAuthenticated}
          />
        )}
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      data-hidden-footer-scene="true"
      className="relative w-full h-[235vh]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Background Layer: Stationary Footer Revealed Behind Foreground Section */}
        <div
          ref={backgroundRef}
          onFocusCapture={handleFooterFocusCapture}
          className="absolute inset-0 z-10 h-full w-full"
        >
          <EditorialFooter
            onNavigate={onNavigate}
            onOpenCookiePreferences={onOpenCookiePreferences}
            isAuthenticated={isAuthenticated}
            sceneControlled
            handlesRef={footerHandlesRef}
          />
        </div>

        {/* Foreground Layer: Existing Final Website Section Lifting Upward on Scroll */}
        <div
          ref={foregroundRef}
          data-footer-foreground="true"
          className="absolute inset-0 z-20 h-full w-full will-change-transform shadow-[0_28px_72px_rgba(24,33,59,0.28)] dark:shadow-[0_28px_72px_rgba(0,0,0,0.75)]"
        >
          {foreground}
        </div>
      </div>
    </div>
  );
};
