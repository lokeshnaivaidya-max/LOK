import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CornerDownLeft,
  FileText,
  Plus,
  Search,
  Settings,
  Shield,
  Wifi,
  X,
} from 'lucide-react';
import { LokBrandLogo, PublicBrandMark } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { MagneticButton, MaskedHeadline } from '../motion/MotionPrimitives';
import { EncryptionShowcase } from './EncryptionShowcase';
import { HiddenFooterScene } from './HiddenFooterScene';
import {
  HeroSketchbookSVG,
  MagnifyingGlassSVG,
  OrangeUnderlineSVG,
} from './SketchIllustrations';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated: boolean;
}

interface OrganizeRow {
  id: string;
  leftLabel: string;
  rightLabel: string;
  strokeClass: string;
  textClass: string;
  pathD: string;
  plusX: number;
  plusY: number;
  icon: React.ReactNode;
}

const ORGANIZE_ROWS: OrganizeRow[] = [
  {
    id: 'github',
    leftLabel: 'GitHub',
    rightLabel: 'Work & Code',
    strokeClass: 'stroke-[#E77A48]',
    textClass: 'text-[#B54B1D] dark:text-[#F49A6E]',
    pathD: 'M 8 28 C 120 -6, 235 76, 352 28',
    plusX: 174,
    plusY: 30,
    icon: <PublicBrandMark brandId="github" size="sm" />,
  },
  {
    id: 'microsoft',
    leftLabel: 'Microsoft',
    rightLabel: 'Productivity',
    strokeClass: 'stroke-[#304DA8] dark:stroke-[#8FA6FF]',
    textClass: 'text-[#304DA8] dark:text-[#8FA6FF]',
    pathD: 'M 8 88 C 122 126, 238 42, 352 88',
    plusX: 224,
    plusY: 74,
    icon: <PublicBrandMark brandId="microsoft" size="sm" />,
  },
  {
    id: 'wifi',
    leftLabel: 'Home Wi-Fi',
    rightLabel: 'Networks',
    strokeClass: 'stroke-[#18213B] dark:stroke-[#94A3B8]',
    textClass: 'text-[#18213B] dark:text-[#CBD5F5]',
    pathD: 'M 8 148 C 132 108, 228 190, 352 148',
    plusX: 256,
    plusY: 168,
    icon: (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DEE3FF] dark:bg-[#131620] text-[#304DA8] dark:text-[#8FA6FF]"
        aria-hidden="true"
      >
        <Wifi className="h-3.5 w-3.5" />
      </span>
    ),
  },
  {
    id: 'notes',
    leftLabel: 'Private notes',
    rightLabel: 'Personal',
    strokeClass: 'stroke-[#E77A48]',
    textClass: 'text-[#B54B1D] dark:text-[#F49A6E]',
    pathD: 'M 8 208 C 128 240, 236 170, 352 208',
    plusX: 132,
    plusY: 214,
    icon: (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#FCE0CC] dark:bg-[#171210] text-[#E77A48]"
        aria-hidden="true"
      >
        <FileText className="h-3.5 w-3.5" />
      </span>
    ),
  },
];

const FICTIONAL_SEARCH_EXAMPLES = [
  {
    query: 'Find my GitHub login',
    title: 'GitHub',
    category: 'Developer',
    icon: <PublicBrandMark brandId="github" size="sm" />,
  },
  {
    query: 'Show my SBI login',
    title: 'State Bank of India',
    category: 'Banking',
    icon: <PublicBrandMark brandId="sbi" size="sm" />,
  },
  {
    query: 'Home Wi-Fi password',
    title: 'Home Wi-Fi',
    category: 'Networks',
    icon: (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DEE3FF] dark:bg-[#131620] text-[#304DA8] dark:text-[#8FA6FF]"
        aria-hidden="true"
      >
        <Wifi className="h-3.5 w-3.5" />
      </span>
    ),
  },
];

const PHONE_DEMO_ITEMS = [
  {
    id: 'gh',
    title: 'GitHub',
    subtitle: 'Developer',
    icon: <PublicBrandMark brandId="github" size="sm" />,
  },
  {
    id: 'gg',
    title: 'Google',
    subtitle: 'Personal',
    icon: <PublicBrandMark brandId="google" size="sm" />,
  },
  {
    id: 'gm',
    title: 'Gmail',
    subtitle: 'Email',
    icon: <PublicBrandMark brandId="gmail" size="sm" />,
  },
  {
    id: 'ig',
    title: 'Instagram',
    subtitle: 'Social',
    icon: <PublicBrandMark brandId="instagram" size="sm" />,
  },
  {
    id: 'sbi',
    title: 'State Bank of India',
    subtitle: 'Banking',
    icon: <PublicBrandMark brandId="sbi" size="sm" />,
  },
  {
    id: 'ms',
    title: 'Microsoft',
    subtitle: 'Work',
    icon: <PublicBrandMark brandId="microsoft" size="sm" />,
  },
  {
    id: 'wf',
    title: 'Home Wi-Fi',
    subtitle: 'Network',
    icon: (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#DEE3FF] dark:bg-[#131620] text-[#304DA8] dark:text-[#8FA6FF] shrink-0"
        aria-hidden="true"
      >
        <Wifi className="h-3.5 w-3.5" />
      </span>
    ),
  },
  {
    id: 'sn',
    title: 'Secure note',
    subtitle: 'Personal',
    icon: (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#FCE0CC] dark:bg-[#171210] text-[#E77A48] shrink-0"
        aria-hidden="true"
      >
        <FileText className="h-3.5 w-3.5" />
      </span>
    ),
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [hoveredOrganize, setHoveredOrganize] = useState<string | null>(null);
  const [keepQuery, setKeepQuery] = useState('Find my GitHub login');
  const [phoneQuery, setPhoneQuery] = useState('');

  const keepMatch = useMemo(() => {
    const q = keepQuery.toLowerCase().trim();
    if (q.includes('sbi') || q.includes('bank')) {
      return FICTIONAL_SEARCH_EXAMPLES[1];
    }
    if (q.includes('wi') || q.includes('wifi') || q.includes('network')) {
      return FICTIONAL_SEARCH_EXAMPLES[2];
    }
    return FICTIONAL_SEARCH_EXAMPLES[0];
  }, [keepQuery]);

  const phoneItems = useMemo(() => {
    const q = phoneQuery.toLowerCase().trim();
    if (!q) return PHONE_DEMO_ITEMS.slice(0, 6);
    return PHONE_DEMO_ITEMS.filter(
      (i) => i.title.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q)
    );
  }, [phoneQuery]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.sketch-reveal').forEach((el) => {
        gsap.from(el, {
          y: 20,
          opacity: 0,
          duration: 0.68,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
        });
      });

      const curvePaths = gsap.utils.toArray<SVGPathElement>('.organize-curve, .spine-draw');
      const curveLengths = curvePaths.map((path) => path.getTotalLength());
      curvePaths.forEach((path, idx) => {
        const len = curveLengths[idx];
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          duration: 1.0,
          delay: (idx % 4) * 0.08,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: path,
            start: 'top 90%',
            once: true,
          },
        });
      });

      // Subtle scroll-linked float on overlapping hero sketchbook illustration
      gsap.to('.hero-float-parallax', {
        y: -18,
        ease: 'none',
        scrollTrigger: {
          trigger: '#hero-canvas',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.7,
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const openVaultTarget = isAuthenticated ? '/vault' : '/auth';

  const handleSpaLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5]">
      {/* Discreet integrated brand presence directly on the paper-white canvas */}
      <header className="relative z-20 bg-[#F6F7FA] dark:bg-[#060606] mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-7 lg:px-8">
        <a
          href="/"
          onClick={(e) => handleSpaLink(e, '/')}
          aria-label="LOK home"
          className="inline-block"
        >
          <LokBrandLogo size="sm" surface="light" />
        </a>
        <div className="flex items-center gap-4 shrink-0">
          <ThemeToggle />
          <a
            href={openVaultTarget}
            onClick={(e) => handleSpaLink(e, openVaultTarget)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open vault</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main className="relative z-20 bg-[#F6F7FA] dark:bg-[#060606]">
        {/* Opening Asymmetric Sketchbook Composition */}
        <section id="hero-canvas" className="relative pt-10 pb-12 sm:pt-14 sm:pb-16">
          <div className="mx-auto w-full max-w-6xl px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A] dark:text-[#A1A1AA]">
                  Your personal password manager
                </p>

                <h1 className="font-serif text-[3.4rem] leading-[0.95] tracking-[-0.02em] sm:text-[4.6rem] lg:text-[5.25rem] text-[#171D30] dark:text-[#F4F4F5]">
                  <MaskedHeadline>Lock.</MaskedHeadline>
                  <MaskedHeadline delay={0.08}>Organize.</MaskedHeadline>
                  <span className="relative inline-block">
                    <MaskedHeadline delay={0.16}>
                      <em className="italic text-[#304DA8] dark:text-[#8FA6FF] font-serif">Keep.</em>
                    </MaskedHeadline>
                    <OrangeUnderlineSVG className="mt-1 w-36 sm:w-44" />
                  </span>
                </h1>

                <p className="max-w-md text-[15px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                  One quiet place for every password, private note, API key, and recovery
                  code—protected on your device before it ever syncs.
                </p>

                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <MagneticButton
                    type="button"
                    onClick={() => onNavigate(openVaultTarget)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-3 text-[13px] font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors cursor-pointer"
                  >
                    <span>Open your vault</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </MagneticButton>

                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById('encryption-flow')
                        ?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:text-[#18213B] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <span>See how it works</span>
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 flex items-center justify-center lg:justify-end">
                <div className="hero-float-parallax w-full max-w-[490px] lg:-mb-16 relative z-10">
                  <HeroSketchbookSVG className="w-full h-auto" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Organic curved ink bridge flowing seamlessly into the soft periwinkle encryption visual band */}
        <section
          id="encryption-flow"
          className="relative bg-[#DEE3FF] dark:bg-[#131620] pt-16 pb-16 sm:pt-20 sm:pb-20 text-[#171D30] dark:text-[#F4F4F5]"
        >
          {/* Top wave contour blending paper white into periwinkle without hard boxy slide bars */}
          <svg
            viewBox="0 0 1440 56"
            fill="none"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -top-[42px] left-0 w-full h-[44px]"
            aria-hidden="true"
          >
            <path
              d="M0 44 C 360 4, 920 56, 1440 14 L 1440 56 L 0 56 Z"
              className="fill-[#DEE3FF] dark:fill-[#131620]"
            />
            <path
              d="M0 44 C 360 4, 920 56, 1440 14"
              strokeWidth="1.5"
              opacity="0.35"
              className="spine-draw stroke-[#304DA8] dark:stroke-[#8FA6FF]"
            />
          </svg>

          <div className="mx-auto max-w-6xl px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6 sketch-reveal">
                <EncryptionShowcase />
              </div>

              <div className="lg:col-span-6 space-y-6 sketch-reveal">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                  PRIVATE BY DESIGN
                </p>

                <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.9rem] tracking-[-0.02em]">
                  Your secrets stay yours.
                </h2>

                <p className="max-w-lg text-[15px] leading-relaxed text-[#171D30]/82 dark:text-[#E4E4E7]">
                  Your private information is encrypted on your device before it is synchronized.
                  Only you can unlock your vault with your personal passphrase.
                </p>

                <div className="pt-1">
                  <a
                    href="/security"
                    onClick={(e) => handleSpaLink(e, '/security')}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:text-[#18213B] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
                  >
                    <span>Learn about security</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Flowing Editorial Organize Stream (#F6F7FA) */}
        <section id="organize" className="bg-[#F6F7FA] dark:bg-[#060606] py-16 sm:py-20 text-[#171D30] dark:text-[#F4F4F5]">
          <div className="mx-auto max-w-6xl px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end sketch-reveal">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A] dark:text-[#A1A1AA]">
                  ORGANIZED WITHOUT CLUTTER
                </p>
                <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.8rem] tracking-[-0.02em]">
                  A little less chaos.
                </h2>
              </div>
              <p className="lg:col-span-5 text-[15px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                Work accounts, banking logins, Wi-Fi passwords, and private notes settle cleanly
                into your personal collections.
              </p>
            </div>

            <div className="mt-12 sketch-reveal">
              <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_140px] items-center gap-6">
                <div className="space-y-8">
                  {ORGANIZE_ROWS.map((row) => {
                    const active = hoveredOrganize === row.id;
                    const dimmed = hoveredOrganize !== null && !active;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onMouseEnter={() => setHoveredOrganize(row.id)}
                        onMouseLeave={() => setHoveredOrganize(null)}
                        onFocus={() => setHoveredOrganize(row.id)}
                        onBlur={() => setHoveredOrganize(null)}
                        onClick={() => onNavigate(openVaultTarget)}
                        className={`flex w-full items-center gap-3 text-left transition-opacity cursor-pointer ${
                          dimmed ? 'opacity-40' : 'opacity-100'
                        }`}
                      >
                        <span className="flex h-7 w-7 items-center justify-center shrink-0">
                          {row.icon}
                        </span>
                        <span className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">{row.leftLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="hidden md:block">
                  <svg
                    viewBox="0 -10 360 256"
                    fill="none"
                    className="w-full h-[240px]"
                    aria-hidden="true"
                  >
                    {ORGANIZE_ROWS.map((row) => {
                      const active = hoveredOrganize === row.id;
                      const dimmed = hoveredOrganize !== null && !active;
                      return (
                        <g
                          key={row.id}
                          style={{
                            opacity: dimmed ? 0.22 : 1,
                            transition: 'opacity 220ms ease',
                          }}
                        >
                          <path
                            d={row.pathD}
                            strokeWidth={active ? '2.6' : '1.7'}
                            strokeLinecap="round"
                            className={`organize-curve ${row.strokeClass}`}
                          />
                          <path
                            d={`M ${row.plusX} ${row.plusY - 5} V ${row.plusY + 5} M ${
                              row.plusX - 5
                            } ${row.plusY} H ${row.plusX + 5}`}
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            opacity="0.75"
                            className={row.strokeClass}
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="hidden md:flex flex-col space-y-9">
                  {ORGANIZE_ROWS.map((row) => {
                    const dimmed = hoveredOrganize !== null && hoveredOrganize !== row.id;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onMouseEnter={() => setHoveredOrganize(row.id)}
                        onMouseLeave={() => setHoveredOrganize(null)}
                        onFocus={() => setHoveredOrganize(row.id)}
                        onBlur={() => setHoveredOrganize(null)}
                        onClick={() => onNavigate(openVaultTarget)}
                        className={`text-sm font-medium transition-opacity cursor-pointer text-left ${row.textClass} ${
                          dimmed ? 'opacity-40' : 'opacity-100'
                        }`}
                      >
                        {row.rightLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#171D30]/10 dark:border-white/12 pt-5 md:hidden">
                {ORGANIZE_ROWS.map((row) => (
                  <div key={row.id} className="flex items-center justify-between text-xs py-1">
                    <span className="text-[#5E657A] dark:text-[#A1A1AA]">{row.leftLabel}</span>
                    <span className={`font-medium ${row.textClass}`}>
                      → {row.rightLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Combined Warm Peach Discovery + Handheld Companion Asymmetric Composition */}
        <section className="relative bg-[#FCE0CC] dark:bg-[#171210] py-16 sm:py-22 text-[#171D30] dark:text-[#F4F4F5]">
          <div className="mx-auto max-w-6xl px-6 lg:px-8">
            <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
              {/* Left: Plain-language search demo + magnifying lens */}
              <div className="lg:col-span-7 space-y-6 sketch-reveal">
                <div className="flex flex-col sm:flex-row sm:items-end gap-6">
                  <div className="space-y-4">
                    <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A] dark:text-[#A1A1AA]">
                      INSTANT SEARCH
                    </p>
                    <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.9rem] tracking-[-0.02em]">
                      Find it.
                      <br />
                      Just like that.
                    </h2>
                  </div>
                  <MagnifyingGlassSVG found className="w-40 sm:w-44 h-auto shrink-0" />
                </div>

                <p className="max-w-md text-[15px] leading-relaxed text-[#171D30]/80 dark:text-[#D4D4D8]">
                  Press <span className="font-medium text-[#171D30] dark:text-[#F4F4F5]">⌘K</span> anytime inside your
                  vault to pull up the right login, bank account, or Wi-Fi password in an instant.
                </p>

                <div className="max-w-md space-y-3 pt-1">
                  <div className="flex items-center gap-2.5 border-b border-[#171D30]/35 dark:border-white/30 pb-2 focus-within:border-[#304DA8]">
                    <Search className="h-4 w-4 text-[#5E657A] dark:text-[#A1A1AA] shrink-0" aria-hidden="true" />
                    <input
                      type="text"
                      value={keepQuery}
                      onChange={(e) => setKeepQuery(e.target.value)}
                      aria-label="Try sample vault query"
                      placeholder="Find my GitHub login"
                      className="w-full bg-transparent text-sm font-medium text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A] dark:placeholder:text-[#A1A1AA]/75 focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(openVaultTarget)}
                    className="flex w-full items-center justify-between border-b border-[#171D30]/15 dark:border-white/16 py-2.5 text-left hover:border-[#304DA8] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      {keepMatch.icon}
                      <span className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">{keepMatch.title}</span>
                      <span className="text-xs text-[#5E657A] dark:text-[#A1A1AA]">{keepMatch.category}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF]">
                      <span>Open</span>
                      <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </button>

                  <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
                    {FICTIONAL_SEARCH_EXAMPLES.map((ex) => (
                      <button
                        key={ex.query}
                        type="button"
                        onClick={() => setKeepQuery(ex.query)}
                        className={`hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer ${
                          keepQuery === ex.query ? 'text-[#304DA8] dark:text-[#8FA6FF] underline underline-offset-4' : ''
                        }`}
                      >
                        {ex.query}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Interactive Mobile Companion Phone Frame */}
              <div className="lg:col-span-5 flex flex-col items-center lg:items-end sketch-reveal">
                <div className="w-[280px] rounded-[34px] border-[6px] border-[#18213B] dark:border-zinc-800 bg-[#F6F7FA] dark:bg-[#060606] p-3.5 shadow-[0_22px_50px_rgba(24,33,59,0.16)]">
                  <div className="flex items-center justify-between px-2 text-[10px] font-medium text-[#171D30]/75 dark:text-[#D4D4D8]">
                    <span>9:41</span>
                    <span className="h-3.5 w-14 rounded-full bg-[#18213B] dark:bg-zinc-800" aria-hidden="true" />
                    <span className="tracking-tight">5G</span>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between px-1">
                    <LokBrandLogo size="xs" surface="light" />
                    <button
                      type="button"
                      onClick={() => onNavigate(openVaultTarget)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#304DA8] dark:text-[#8FA6FF] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>New</span>
                    </button>
                  </div>

                  <div className="mt-3.5 px-1">
                    <div className="font-serif text-xl text-[#171D30] dark:text-[#F4F4F5]">All items</div>
                    <div className="mt-1.5 flex items-center gap-1.5 border-b border-[#171D30]/15 dark:border-white/16 pb-1.5">
                      <Search className="h-3 w-3 text-[#5E657A] dark:text-[#A1A1AA]" aria-hidden="true" />
                      <input
                        type="text"
                        value={phoneQuery}
                        onChange={(e) => setPhoneQuery(e.target.value)}
                        placeholder="Filter mobile preview"
                        aria-label="Filter mobile preview items"
                        className="w-full bg-transparent text-[11px] text-[#171D30] dark:text-[#F4F4F5] placeholder:text-[#5E657A] dark:placeholder:text-[#A1A1AA]/75 focus:outline-none"
                      />
                      {phoneQuery && (
                        <button
                          type="button"
                          onClick={() => setPhoneQuery('')}
                          aria-label="Clear mobile preview search"
                          className="text-[#5E657A] dark:text-[#A1A1AA] cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-1.5 divide-y divide-[#171D30]/8 dark:divide-white/10">
                    {phoneItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onNavigate(openVaultTarget)}
                        className="flex w-full items-center gap-2.5 px-1 py-2 text-left hover:bg-[#DEE3FF]/45 dark:hover:bg-[#1A2033]/70 rounded transition-colors cursor-pointer"
                      >
                        {item.icon}
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] truncate">
                            {item.title}
                          </div>
                          <div className="text-[10px] text-[#5E657A] dark:text-[#A1A1AA]">{item.subtitle}</div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-around border-t border-[#171D30]/10 dark:border-white/12 pt-2.5 text-[10px] text-[#5E657A] dark:text-[#A1A1AA]">
                    <span className="inline-flex flex-col items-center gap-0.5 text-[#304DA8] dark:text-[#8FA6FF] font-medium">
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Vault</span>
                    </span>
                    <span className="inline-flex flex-col items-center gap-0.5">
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Search</span>
                    </span>
                    <span className="inline-flex flex-col items-center gap-0.5">
                      <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Settings</span>
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-[#5E657A] dark:text-[#A1A1AA]">
                  Responsive on desktop, tablet, and phone
                </p>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Two-Layer Sticky Scroll Scene: Existing #privacy Foreground Uncovering Stationary Footer */}
      <HiddenFooterScene
        onNavigate={onNavigate}
        onOpenCookiePreferences={onOpenCookiePreferences}
        isAuthenticated={isAuthenticated}
        foreground={
          <section
            id="privacy"
            aria-label="Simple account access"
            className="w-full bg-[#18213B] dark:bg-[#0B0C10] py-12 sm:py-16 text-[#F6F7FA]"
          >
            <div className="mx-auto w-full max-w-6xl px-6 lg:px-8">
              <div className="grid grid-cols-1 items-center gap-8 sm:gap-10 lg:grid-cols-12">
                <div className="lg:col-span-6 space-y-4 sm:space-y-6 sketch-reveal">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#DEE3FF]/65">
                    SIMPLE ACCESS
                  </p>

                  <h2 className="font-serif text-[2.6rem] leading-[0.98] sm:text-[3.9rem] tracking-[-0.02em] text-[#F6F7FA]">
                    Your vault.
                    <br />
                    Your key.
                  </h2>

                  <p className="max-w-md text-[14px] sm:text-[15px] leading-relaxed text-[#DEE3FF]/78">
                    Sign in with Google or GitHub, then unlock your personal vault with a passphrase
                    that only you know.
                  </p>

                  <div className="flex flex-wrap items-center gap-5">
                    <MagneticButton
                      type="button"
                      onClick={() => onNavigate(openVaultTarget)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#F6F7FA] px-5 py-2.5 text-xs font-medium text-[#171D30] hover:bg-[#DEE3FF] transition-colors cursor-pointer"
                    >
                      <span>Open your vault</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </MagneticButton>

                    <a
                      href="/security"
                      onClick={(e) => handleSpaLink(e, '/security')}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#DEE3FF] hover:text-[#E77A48] transition-colors cursor-pointer"
                    >
                      <span>Learn about security</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-6 sketch-reveal">
                  <div className="relative pl-12 space-y-6 sm:space-y-9 max-w-md lg:ml-auto">
                    <div
                      className="absolute left-4 top-3 bottom-3 w-px border-l border-dashed border-[#DEE3FF]/30"
                      aria-hidden="true"
                    />

                    <div className="relative flex items-start gap-4">
                      <span className="absolute -left-12 flex h-8 w-8 items-center justify-center rounded-full bg-[#DEE3FF] dark:bg-[#131620] text-xs font-semibold text-[#171D30] dark:text-[#F4F4F5]">
                        01
                      </span>
                      <div>
                        <h3 className="text-base font-medium text-[#F6F7FA]">Sign in</h3>
                        <p className="mt-0.5 text-sm text-[#DEE3FF]/75">
                          Continue securely with Google or GitHub.
                        </p>
                      </div>
                    </div>

                    <div className="relative flex items-start gap-4">
                      <span className="absolute -left-12 flex h-8 w-8 items-center justify-center rounded-full bg-[#E77A48] text-xs font-semibold text-[#171D30]">
                        02
                      </span>
                      <div>
                        <h3 className="text-base font-medium text-[#F6F7FA]">Unlock your vault</h3>
                        <p className="mt-0.5 text-sm text-[#DEE3FF]/75">
                          Your personal passphrase keeps your vault protected.
                        </p>
                      </div>
                    </div>

                    <div className="relative flex items-start gap-4">
                      <span className="absolute -left-12 flex h-8 w-8 items-center justify-center rounded-full bg-[#304DA8] text-xs font-semibold text-[#FFFFFF]">
                        03
                      </span>
                      <div>
                        <h3 className="text-base font-medium text-[#F6F7FA]">Access anywhere</h3>
                        <p className="mt-0.5 text-sm text-[#DEE3FF]/75">
                          Your encrypted information stays synchronized across your devices.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        }
      />
    </div>
  );
};
