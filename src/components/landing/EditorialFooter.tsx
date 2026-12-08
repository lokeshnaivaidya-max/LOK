import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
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
      const letters = gsap.utils.toArray<HTMLElement>('.footer-wordmark-letter');
      if (letters.length) {
        gsap.set(letters, { yPercent: 108, opacity: 0.25 });
        gsap.to(letters, {
          yPercent: 0,
          opacity: 1,
          duration: 1.05,
          stagger: 0.11,
          ease: 'power4.out',
          scrollTrigger: {
            trigger: '.footer-wordmark-stage',
            start: 'top 88%',
            once: true,
          },
        });
      }

      gsap.fromTo(
        '.footer-wordmark-parallax',
        { y: 22 },
        {
          y: -12,
          ease: 'none',
          scrollTrigger: {
            trigger: '.footer-wordmark-stage',
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: 0.7,
          },
        }
      );

      gsap.utils.toArray<SVGPathElement>('.footer-sketch-stroke').forEach((path, idx) => {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          duration: 1.25,
          delay: idx * 0.14,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.footer-wordmark-stage',
            start: 'top 90%',
            once: true,
          },
        });
      });
    }, footerRef);

    return () => ctx.revert();
  }, []);

  const linkClass =
    'text-[13px] text-[#171D30]/78 hover:text-[#304DA8] transition-colors whitespace-nowrap cursor-pointer';

  return (
    <footer
      ref={footerRef}
      className="relative bg-[#F6F7FA] text-[#171D30] border-t border-[#171D30]/10 overflow-hidden"
    >
      <div className="mx-auto max-w-6xl px-6 pt-14 pb-8 lg:px-8">
        {/* Top quiet editorial row */}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between pb-10 border-b border-[#171D30]/10">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <LokBrandLogo size="sm" surface="light" />
              <span className="font-serif text-xl italic text-[#304DA8]">
                Lock. Organize. Keep.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5E657A]">
              <a
                href="mailto:lokvaultsafe@gmail.com"
                className="font-mono text-[#171D30] hover:text-[#304DA8] transition-colors"
              >
                lokvaultsafe@gmail.com
              </a>
              <span aria-hidden="true">·</span>
              <span>© {year} LOK</span>
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:items-end">
            <nav aria-label="Footer legal and support" className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
              <button type="button" onClick={() => onNavigate('/privacy')} className={linkClass}>
                Privacy Policy
              </button>
              <button type="button" onClick={() => onNavigate('/terms')} className={linkClass}>
                Terms of Use
              </button>
              <button type="button" onClick={() => onNavigate('/cookies')} className={linkClass}>
                Cookie Policy
              </button>
              <button type="button" onClick={onOpenCookiePreferences} className={linkClass}>
                Cookie Preferences
              </button>
              <button type="button" onClick={() => onNavigate('/security')} className={linkClass}>
                Security
              </button>
              <button type="button" onClick={() => onNavigate('/contact')} className={linkClass}>
                Contact
              </button>
            </nav>

            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
              className="inline-flex items-center gap-1.5 self-start lg:self-end text-xs font-medium text-[#304DA8] hover:text-[#18213B] transition-colors cursor-pointer"
            >
              <span>Open your vault</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Giant Pure-Black Cinematic Wordmark Composition */}
        <div className="footer-wordmark-stage relative pt-6 pb-2 select-none">
          {/* Thin sketchbook lines framing the giant typography */}
          <svg
            viewBox="0 0 1200 110"
            fill="none"
            className="pointer-events-none w-full h-10 sm:h-14 mb-1"
            aria-hidden="true"
          >
            <path
              d="M 10 82 C 260 22, 520 96, 810 38 C 970 8, 1095 44, 1190 24"
              stroke="#304DA8"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
              className="footer-sketch-stroke"
            />
            <path
              d="M 88 94 C 310 66, 480 102, 740 72"
              stroke="#E77A48"
              strokeWidth="1.7"
              strokeLinecap="round"
              opacity="0.7"
              className="footer-sketch-stroke"
            />
          </svg>

          <div
            className="footer-wordmark-parallax w-full flex items-baseline justify-center overflow-hidden py-1"
            aria-label="LOK"
          >
            <h2 className="w-full text-center font-serif font-bold text-[#000000] text-[37vw] sm:text-[34vw] lg:text-[24rem] xl:text-[26rem] tracking-[0.045em] leading-[0.94] scale-x-[1.18] sm:scale-x-[1.2] origin-center">
              <span className="inline-block overflow-hidden align-bottom pt-[0.05em] pb-[0.03em] px-[0.02em]">
                <span className="footer-wordmark-letter inline-block">L</span>
              </span>
              <span className="inline-block overflow-hidden align-bottom pt-[0.05em] pb-[0.03em] px-[0.015em]">
                <span className="footer-wordmark-letter inline-block">O</span>
              </span>
              <span className="inline-block overflow-hidden align-bottom pt-[0.05em] pb-[0.03em] px-[0.02em]">
                <span className="footer-wordmark-letter inline-block">K</span>
              </span>
            </h2>
          </div>

          <svg
            viewBox="0 0 1200 44"
            fill="none"
            className="pointer-events-none w-full h-6 sm:h-8 mt-2"
            aria-hidden="true"
          >
            <path
              d="M 24 22 C 320 4, 720 40, 1176 14"
              stroke="#171D30"
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity="0.25"
              className="footer-sketch-stroke"
            />
          </svg>
        </div>
      </div>
    </footer>
  );
};
