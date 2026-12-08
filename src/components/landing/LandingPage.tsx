import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Code2,
  CornerDownLeft,
  FileText,
  Hash,
  KeyRound,
  Mail,
  Plus,
  Search,
  Settings,
  Shield,
  Wifi,
  X,
} from 'lucide-react';
import { LokBrandLogo } from '../branding/LokLogo';
import { MagneticButton, MaskedHeadline } from '../motion/MotionPrimitives';
import { LandingNav } from './LandingNav';
import {
  FooterWavesSVG,
  HandDrawnKeySVG,
  HeroSketchbookSVG,
  MagnifyingGlassSVG,
  OrangeUnderlineSVG,
} from './SketchIllustrations';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onNavigate: (to: string) => void;
  isAuthenticated: boolean;
  autostartDemo?: boolean;
}

interface OrganizeRow {
  id: string;
  leftLabel: string;
  rightLabel: string;
  color: string;
  pathD: string;
  plusX: number;
  plusY: number;
  icon: React.ReactNode;
}

const ORGANIZE_ROWS: OrganizeRow[] = [
  {
    id: 'github',
    leftLabel: 'GitHub',
    rightLabel: 'Developer',
    color: '#E77A48',
    pathD: 'M 8 28 C 120 -6, 235 76, 352 28',
    plusX: 174,
    plusY: 30,
    icon: <KeyRound className="h-4 w-4 text-[#E77A48]" aria-hidden="true" />,
  },
  {
    id: 'college',
    leftLabel: 'College email',
    rightLabel: 'Education',
    color: '#304DA8',
    pathD: 'M 8 88 C 122 126, 238 42, 352 88',
    plusX: 224,
    plusY: 74,
    icon: <span className="font-mono text-sm font-semibold text-[#171D30]">@</span>,
  },
  {
    id: 'wifi',
    leftLabel: 'Home Wi-Fi',
    rightLabel: 'Networks',
    color: '#18213B',
    pathD: 'M 8 148 C 132 108, 228 190, 352 148',
    plusX: 256,
    plusY: 168,
    icon: <Hash className="h-4 w-4 text-[#304DA8]" aria-hidden="true" />,
  },
  {
    id: 'notes',
    leftLabel: 'Private notes',
    rightLabel: 'Personal',
    color: '#E77A48',
    pathD: 'M 8 208 C 128 240, 236 170, 352 208',
    plusX: 132,
    plusY: 214,
    icon: <FileText className="h-4 w-4 text-[#E77A48]" aria-hidden="true" />,
  },
];

const FICTIONAL_SEARCH_EXAMPLES = [
  {
    query: 'Find my GitHub login',
    title: 'GitHub',
    category: 'Developer',
    icon: <Code2 className="h-4 w-4 text-[#F6F7FA]" />,
    badgeBg: 'bg-[#18213B]',
  },
  {
    query: 'Show my college email',
    title: 'College email',
    category: 'Education',
    icon: <Mail className="h-4 w-4 text-[#304DA8]" />,
    badgeBg: 'bg-[#DEE3FF]',
  },
  {
    query: 'Home Wi-Fi password',
    title: 'Home Wi-Fi',
    category: 'Networks',
    icon: <Wifi className="h-4 w-4 text-[#304DA8]" />,
    badgeBg: 'bg-[#DEE3FF]',
  },
];

const PHONE_DEMO_ITEMS = [
  {
    id: 'gh',
    title: 'GitHub',
    subtitle: 'Developer',
    icon: <Code2 className="h-3.5 w-3.5 text-[#F6F7FA]" />,
    bg: 'bg-[#18213B]',
  },
  {
    id: 'gg',
    title: 'Google',
    subtitle: 'Personal',
    icon: <span className="text-[11px] font-semibold text-[#304DA8]">G</span>,
    bg: 'bg-[#DEE3FF]',
  },
  {
    id: 'wf',
    title: 'Home Wi-Fi',
    subtitle: 'Network',
    icon: <Wifi className="h-3.5 w-3.5 text-[#304DA8]" />,
    bg: 'bg-[#DEE3FF]',
  },
  {
    id: 'sn',
    title: 'Secure note',
    subtitle: 'Personal',
    icon: <FileText className="h-3.5 w-3.5 text-[#E77A48]" />,
    bg: 'bg-[#FCE0CC]',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  isAuthenticated,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [activeNav, setActiveNav] = useState<'hero' | 'features' | 'privacy' | 'how-it-works'>(
    'hero'
  );
  const [hoveredOrganize, setHoveredOrganize] = useState<string | null>(null);
  const [keepQuery, setKeepQuery] = useState('Find my GitHub login');
  const [encryptionDrawerOpen, setEncryptionDrawerOpen] = useState(false);
  const [phoneQuery, setPhoneQuery] = useState('');

  const keepMatch = useMemo(() => {
    const q = keepQuery.toLowerCase().trim();
    if (q.includes('college') || q.includes('email') || q.includes('edu')) {
      return FICTIONAL_SEARCH_EXAMPLES[1];
    }
    if (q.includes('wi') || q.includes('wifi') || q.includes('network')) {
      return FICTIONAL_SEARCH_EXAMPLES[2];
    }
    return FICTIONAL_SEARCH_EXAMPLES[0];
  }, [keepQuery]);

  const phoneItems = useMemo(() => {
    const q = phoneQuery.toLowerCase().trim();
    if (!q) return PHONE_DEMO_ITEMS;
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
          y: 24,
          opacity: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            once: true,
          },
        });
      });

      // Organize section left-to-right flowing SVG draw animation
      gsap.utils.toArray<SVGPathElement>('.organize-curve').forEach((path, idx) => {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          duration: 1.05,
          delay: idx * 0.11,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '#organize',
            start: 'top 76%',
            once: true,
          },
        });
      });

      const sections: Array<{ id: string; nav: typeof activeNav }> = [
        { id: 'hero', nav: 'hero' },
        { id: 'lock', nav: 'features' },
        { id: 'keep', nav: 'how-it-works' },
        { id: 'privacy', nav: 'privacy' },
      ];
      sections.forEach(({ id, nav }) => {
        const el = document.getElementById(id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 45%',
          end: 'bottom 45%',
          onEnter: () => setActiveNav(nav),
          onEnterBack: () => setActiveNav(nav),
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const openVaultTarget = isAuthenticated ? '/vault' : '/auth';

  return (
    <div ref={rootRef} className="min-h-screen bg-[#F6F7FA] text-[#171D30]">
      <LandingNav
        onNavigate={onNavigate}
        isAuthenticated={isAuthenticated}
        activeSection={activeNav}
      />

      {/* Screen 01 — Landing Page Hero (#F6F7FA) */}
      <section
        id="hero"
        className="relative bg-[#F6F7FA] pt-10 pb-12 sm:pt-14 sm:pb-16 lg:min-h-[calc(100vh-4rem)] flex flex-col justify-between"
      >
        <div className="mx-auto w-full max-w-6xl px-6 lg:px-8 my-auto">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
                YOUR PERSONAL PASSWORD MANAGER
              </p>

              <h1 className="font-serif text-[3.4rem] leading-[0.95] tracking-[-0.02em] sm:text-[4.5rem] lg:text-[5rem] text-[#171D30]">
                <MaskedHeadline>Lock.</MaskedHeadline>
                <MaskedHeadline delay={0.08}>Organize.</MaskedHeadline>
                <span className="relative inline-block">
                  <MaskedHeadline delay={0.16}>
                    <em className="italic text-[#304DA8] not-italic font-serif italic">Keep.</em>
                  </MaskedHeadline>
                  <OrangeUnderlineSVG className="mt-1 w-36 sm:w-44" />
                </span>
              </h1>

              <p className="max-w-md text-[15px] leading-relaxed text-[#5E657A]">
                One place for every password, private note and digital key.
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <MagneticButton
                  type="button"
                  onClick={() => onNavigate(openVaultTarget)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-5 py-3 text-[13px] font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors cursor-pointer"
                >
                  <span>Open your vault</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </MagneticButton>

                <button
                  type="button"
                  onClick={() => {
                    document.getElementById('lock')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#304DA8] hover:text-[#18213B] transition-colors cursor-pointer"
                >
                  <span>Explore LOK</span>
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-center justify-center">
              <HeroSketchbookSVG className="w-full max-w-[490px] h-auto" />
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 flex w-full max-w-6xl items-center justify-between border-t border-[#171D30]/8 px-6 pt-5 text-[11px] text-[#5E657A] lg:px-8">
          <button
            type="button"
            onClick={() => document.getElementById('lock')?.scrollIntoView({ behavior: 'smooth' })}
            className="inline-flex items-center gap-1 hover:text-[#171D30] cursor-pointer"
          >
            <span>Scroll to explore</span>
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          </button>
          <span className="font-medium tracking-[0.06em] text-[#171D30]/70">
            Lock. Organize. Keep.
          </span>
        </div>
      </section>

      {/* Screen 02 — Lock Section (#DEE3FF) */}
      <section
        id="lock"
        className="bg-[#DEE3FF] py-16 sm:py-24 lg:py-28 text-[#171D30]"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6 sketch-reveal">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
                01 / LOCK
              </p>

              <h2 className="font-serif text-[3.1rem] leading-[0.98] sm:text-[4.1rem] tracking-[-0.02em]">
                Everything
                <br />
                private.
              </h2>

              <p className="max-w-md text-[15px] leading-relaxed text-[#171D30]/78">
                Save your credentials. Reveal them only when you need them.
              </p>

              <p className="text-[13px] font-medium text-[#304DA8]">
                Encrypted before it leaves your device.
              </p>

              <div className="pt-1">
                <MagneticButton
                  type="button"
                  onClick={() => onNavigate(openVaultTarget)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-5 py-3 text-[13px] font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors cursor-pointer"
                >
                  <span>Explore your vault</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </MagneticButton>
              </div>
            </div>

            <div className="lg:col-span-6 flex items-center justify-center sketch-reveal">
              <HandDrawnKeySVG className="w-full max-w-[430px] h-auto" />
            </div>
          </div>

          <div className="mt-16 flex items-center justify-between border-t border-[#171D30]/10 pt-5 text-[11px] text-[#5E657A]">
            <button
              type="button"
              onClick={() =>
                document.getElementById('organize')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1 hover:text-[#171D30] cursor-pointer"
            >
              <span>Next: Organize</span>
              <ArrowDown className="h-3 w-3" aria-hidden="true" />
            </button>
            <span>Lock. Organize. Keep.</span>
          </div>
        </div>
      </section>

      {/* Screen 03 — Organize Section (#F6F7FA) */}
      <section
        id="organize"
        className="bg-[#F6F7FA] py-16 sm:py-24 lg:py-28 text-[#171D30]"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="max-w-xl space-y-4 sketch-reveal">
            <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
              02 / ORGANIZE
            </p>
            <h2 className="font-serif text-[3.1rem] leading-[0.98] sm:text-[4rem] tracking-[-0.02em]">
              A little less chaos.
            </h2>
            <p className="text-[15px] leading-relaxed text-[#5E657A]">
              Work, life and everything in between. In the right place.
            </p>
          </div>

          {/* Open flowing interactive connection diagram (zero cards) */}
          <div className="mt-14 sketch-reveal">
            <div className="grid grid-cols-1 md:grid-cols-[190px_1fr_140px] items-center gap-6">
              {/* Left credential types */}
              <div className="space-y-9">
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
                      <span className="flex h-6 w-6 items-center justify-center shrink-0">
                        {row.icon}
                      </span>
                      <span className="text-sm font-medium text-[#171D30]">{row.leftLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Flowing hand-drawn curves */}
              <div className="hidden md:block">
                <svg
                  viewBox="0 -10 360 256"
                  fill="none"
                  className="w-full h-[248px]"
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
                          stroke={row.color}
                          strokeWidth={active ? '2.6' : '1.7'}
                          strokeLinecap="round"
                          className="organize-curve"
                        />
                        <path
                          d={`M ${row.plusX} ${row.plusY - 5} V ${row.plusY + 5} M ${
                            row.plusX - 5
                          } ${row.plusY} H ${row.plusX + 5}`}
                          stroke={row.color}
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          opacity="0.75"
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Right collections */}
              <div className="hidden md:flex flex-col space-y-9 text-right md:text-left">
                {ORGANIZE_ROWS.map((row) => {
                  const active = hoveredOrganize === row.id;
                  const dimmed = hoveredOrganize !== null && !active;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onMouseEnter={() => setHoveredOrganize(row.id)}
                      onMouseLeave={() => setHoveredOrganize(null)}
                      onClick={() => onNavigate(openVaultTarget)}
                      className={`text-sm font-medium transition-opacity cursor-pointer text-left ${
                        dimmed ? 'opacity-40' : 'opacity-100'
                      }`}
                      style={{ color: row.color }}
                    >
                      {row.rightLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile pairing hint */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#171D30]/10 pt-5 md:hidden">
              {ORGANIZE_ROWS.map((row) => (
                <div key={row.id} className="flex items-center justify-between text-xs py-1">
                  <span className="text-[#5E657A]">{row.leftLabel}</span>
                  <span className="font-medium" style={{ color: row.color }}>
                    → {row.rightLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-16 flex items-center justify-between border-t border-[#171D30]/10 pt-5 text-[11px] text-[#5E657A]">
            <button
              type="button"
              onClick={() =>
                document.getElementById('keep')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1 hover:text-[#171D30] cursor-pointer"
            >
              <span>Next: Keep</span>
              <ArrowDown className="h-3 w-3" aria-hidden="true" />
            </button>
            <span>Lock. Organize. Keep.</span>
          </div>
        </div>
      </section>

      {/* Screen 04 — Keep Section (#FCE0CC) */}
      <section
        id="keep"
        className="bg-[#FCE0CC] py-16 sm:py-24 lg:py-28 text-[#171D30]"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6 sketch-reveal">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
                03 / KEEP
              </p>

              <h2 className="font-serif text-[3.1rem] leading-[0.98] sm:text-[4.1rem] tracking-[-0.02em]">
                Find it.
                <br />
                Just like that.
              </h2>

              <p className="max-w-md text-[15px] leading-relaxed text-[#171D30]/78">
                No digging through folders. No trying to remember which account you used.
              </p>

              <div className="pt-1">
                <MagneticButton
                  type="button"
                  onClick={() => onNavigate(openVaultTarget)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-5 py-3 text-[13px] font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors cursor-pointer"
                >
                  <span>Open your vault</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </MagneticButton>
              </div>
            </div>

            {/* Right: Magnifying glass + open underline search demo (NO card box) */}
            <div className="lg:col-span-6 flex flex-col items-center sketch-reveal">
              <MagnifyingGlassSVG found className="w-60 sm:w-64 h-auto" />

              <div className="mt-4 w-full max-w-sm space-y-3">
                <div className="flex items-center gap-2.5 border-b border-[#171D30]/35 pb-2">
                  <Search className="h-4 w-4 text-[#5E657A] shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={keepQuery}
                    onChange={(e) => setKeepQuery(e.target.value)}
                    aria-label="Try sample vault query"
                    placeholder="Find my GitHub login"
                    className="w-full bg-transparent text-sm font-medium text-[#171D30] placeholder:text-[#5E657A] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(openVaultTarget)}
                  className="flex w-full items-center justify-between border-b border-[#171D30]/15 py-2.5 text-left hover:border-[#304DA8] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded ${keepMatch.badgeBg}`}
                    >
                      {keepMatch.icon}
                    </span>
                    <span className="text-sm font-medium text-[#171D30]">{keepMatch.title}</span>
                    <span className="text-xs text-[#5E657A]">{keepMatch.category}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#304DA8]">
                    <span>Open</span>
                    <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                  </span>
                </button>

                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#5E657A]">
                  {FICTIONAL_SEARCH_EXAMPLES.map((ex) => (
                    <button
                      key={ex.query}
                      type="button"
                      onClick={() => setKeepQuery(ex.query)}
                      className={`hover:text-[#171D30] transition-colors cursor-pointer ${
                        keepQuery === ex.query ? 'text-[#304DA8] underline underline-offset-4' : ''
                      }`}
                    >
                      {ex.query}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-16 flex items-center justify-between border-t border-[#171D30]/10 pt-5 text-[11px] text-[#5E657A]">
            <button
              type="button"
              onClick={() =>
                document.getElementById('privacy')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center gap-1 hover:text-[#171D30] cursor-pointer"
            >
              <span>Next: Privacy</span>
              <ArrowDown className="h-3 w-3" aria-hidden="true" />
            </button>
            <span>Lock. Organize. Keep.</span>
          </div>
        </div>
      </section>

      {/* Screen 05 — Privacy Section (#18213B) */}
      <section
        id="privacy"
        className="bg-[#18213B] py-16 sm:py-24 lg:py-28 text-[#F6F7FA]"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6 sketch-reveal">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#DEE3FF]/65">
                PRIVACY
              </p>

              <h2 className="font-serif text-[3.1rem] leading-[0.98] sm:text-[4.1rem] tracking-[-0.02em] text-[#F6F7FA]">
                Your vault.
                <br />
                Your key.
              </h2>

              <p className="max-w-md text-[15px] leading-relaxed text-[#DEE3FF]/78">
                Sign in to your account. Unlock your vault separately. Only your device needs to
                see your secrets.
              </p>

              <div>
                <button
                  type="button"
                  onClick={() => setEncryptionDrawerOpen((v) => !v)}
                  aria-expanded={encryptionDrawerOpen}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#DEE3FF] hover:text-[#E77A48] transition-colors cursor-pointer"
                >
                  <span>Learn about encryption</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right: 3 vertical steps connected by thin line, zero boxes */}
            <div className="lg:col-span-6 sketch-reveal">
              <div className="relative pl-12 space-y-10 max-w-md lg:ml-auto">
                <div
                  className="absolute left-4 top-3 bottom-3 w-px border-l border-dashed border-[#DEE3FF]/30"
                  aria-hidden="true"
                />

                <div className="relative flex items-start gap-4">
                  <span className="absolute -left-12 flex h-8 w-8 items-center justify-center rounded-full bg-[#DEE3FF] font-mono text-xs font-semibold text-[#171D30]">
                    01
                  </span>
                  <div>
                    <h3 className="text-base font-medium text-[#F6F7FA]">Sign in</h3>
                    <p className="mt-0.5 text-sm text-[#DEE3FF]/70">Google, GitHub or Apple</p>
                  </div>
                </div>

                <div className="relative flex items-start gap-4">
                  <span className="absolute -left-12 flex h-8 w-8 items-center justify-center rounded-full bg-[#E77A48] font-mono text-xs font-semibold text-[#FFFFFF]">
                    02
                  </span>
                  <div>
                    <h3 className="text-base font-medium text-[#F6F7FA]">Unlock locally</h3>
                    <p className="mt-0.5 text-sm text-[#DEE3FF]/70">A separate vault passphrase</p>
                  </div>
                </div>

                <div className="relative flex items-start gap-4">
                  <span className="absolute -left-12 flex h-8 w-8 items-center justify-center rounded-full bg-[#304DA8] font-mono text-xs font-semibold text-[#FFFFFF]">
                    03
                  </span>
                  <div>
                    <h3 className="text-base font-medium text-[#F6F7FA]">Sync encrypted</h3>
                    <p className="mt-0.5 text-sm text-[#DEE3FF]/70">
                      Only ciphertext reaches the cloud
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {encryptionDrawerOpen && (
            <div className="mt-10 border-t border-[#DEE3FF]/18 pt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-[#DEE3FF]/80">
              <div>
                <div className="font-medium text-[#F6F7FA]">PBKDF2-SHA256 key derivation</div>
                <p className="mt-1 leading-relaxed">
                  600,000 iterations on a per-user salt unwrap your 256-bit Vault Encryption Key
                  strictly inside Web Crypto memory.
                </p>
              </div>
              <div>
                <div className="font-medium text-[#F6F7FA]">AES-256-GCM record sealing</div>
                <p className="mt-1 leading-relaxed">
                  Every login, note, and collection is encrypted with a fresh random 96-bit IV and
                  authenticated user/record AAD.
                </p>
              </div>
              <div>
                <div className="font-medium text-[#F6F7FA]">True zero-knowledge boundary</div>
                <p className="mt-1 leading-relaxed">
                  Your vault passphrase never leaves your browser. Supabase stores ciphertext and
                  row-level ownership policies only.
                </p>
              </div>
            </div>
          )}

          <div className="mt-16 flex items-center justify-between border-t border-[#DEE3FF]/14 pt-5 text-[11px] text-[#DEE3FF]/65">
            <button
              type="button"
              onClick={() => onNavigate(openVaultTarget)}
              className="inline-flex items-center gap-1 hover:text-[#F6F7FA] cursor-pointer"
            >
              <span>Open your vault</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </button>
            <span>Lock. Organize. Keep.</span>
          </div>
        </div>
      </section>

      {/* Screen 14 — Mobile Showcase (#DEE3FF) */}
      <section
        id="mobile"
        className="bg-[#DEE3FF] py-16 sm:py-24 lg:py-28 text-[#171D30]"
      >
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6 sketch-reveal">
              <h2 className="font-serif text-[3.1rem] leading-[0.98] sm:text-[4.1rem] tracking-[-0.02em]">
                Your vault,
                <br />
                wherever you go.
              </h2>

              <p className="max-w-md text-[15px] leading-relaxed text-[#171D30]/78">
                Your passwords and private notes, right at your fingertips.
              </p>

              <div className="pt-1">
                <MagneticButton
                  type="button"
                  onClick={() => onNavigate(openVaultTarget)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-5 py-3 text-[13px] font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors cursor-pointer"
                >
                  <span>Open vault</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </MagneticButton>
              </div>

              <p className="pt-6 text-[11px] text-[#5E657A]">
                Available on desktop and mobile
              </p>
            </div>

            {/* Right: Crisp Phone UI Preview */}
            <div className="lg:col-span-6 flex justify-center sketch-reveal">
              <div className="w-[268px] rounded-[34px] border-[6px] border-[#18213B] bg-[#F6F7FA] p-3.5 shadow-xl">
                <div className="flex items-center justify-between px-2 text-[10px] font-medium text-[#171D30]/75">
                  <span>9:41</span>
                  <span className="h-3.5 w-14 rounded-full bg-[#18213B]" aria-hidden="true" />
                  <span className="font-mono">5G</span>
                </div>

                <div className="mt-4 flex items-center justify-between px-1">
                  <LokBrandLogo size="xs" surface="light" />
                  <button
                    type="button"
                    onClick={() => onNavigate(openVaultTarget)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#304DA8] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>New</span>
                  </button>
                </div>

                <div className="mt-4 px-1">
                  <div className="font-serif text-xl text-[#171D30]">All items</div>
                  <div className="mt-2 flex items-center gap-1.5 border-b border-[#171D30]/15 pb-1.5">
                    <Search className="h-3 w-3 text-[#5E657A]" aria-hidden="true" />
                    <input
                      type="text"
                      value={phoneQuery}
                      onChange={(e) => setPhoneQuery(e.target.value)}
                      placeholder="Search"
                      aria-label="Filter mobile preview items"
                      className="w-full bg-transparent text-[11px] text-[#171D30] placeholder:text-[#5E657A] focus:outline-none"
                    />
                    {phoneQuery && (
                      <button
                        type="button"
                        onClick={() => setPhoneQuery('')}
                        aria-label="Clear mobile preview search"
                        className="text-[#5E657A] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2 divide-y divide-[#171D30]/8">
                  {phoneItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(openVaultTarget)}
                      className="flex w-full items-center gap-2.5 px-1 py-2.5 text-left hover:bg-[#DEE3FF]/45 rounded transition-colors cursor-pointer"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded ${item.bg} shrink-0`}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#171D30] truncate">
                          {item.title}
                        </div>
                        <div className="text-[10px] text-[#5E657A]">{item.subtitle}</div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-around border-t border-[#171D30]/10 pt-2.5 text-[10px] text-[#5E657A]">
                  <span className="inline-flex flex-col items-center gap-0.5 text-[#304DA8] font-medium">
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
            </div>
          </div>

          <div className="mt-14 flex items-center justify-end border-t border-[#171D30]/10 pt-5 text-[11px] text-[#5E657A]">
            <span>Lock. Organize. Keep.</span>
          </div>
        </div>
      </section>

      {/* Screen 15 — Final CTA & Minimal Footer (#304DA8 Cobalt Blue) */}
      <footer className="relative bg-[#304DA8] text-[#F6F7FA] overflow-hidden">
        <div className="w-full pt-8 sm:pt-12">
          <FooterWavesSVG className="w-full h-24 sm:h-32" />
        </div>

        <div className="mx-auto max-w-6xl px-6 pt-8 pb-16 sm:pb-24 lg:px-8">
          <div className="max-w-2xl space-y-6 sketch-reveal">
            <h2 className="font-serif text-[3.2rem] leading-[0.98] sm:text-[4.4rem] tracking-[-0.02em] text-[#F6F7FA]">
              Lock. Organize. Keep.
            </h2>

            <p className="text-[15px] leading-relaxed text-[#DEE3FF]">
              A personal space for everything you need to keep private.
            </p>

            <div className="pt-2">
              <MagneticButton
                type="button"
                onClick={() => onNavigate(openVaultTarget)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F6F7FA] px-5 py-3 text-[13px] font-medium text-[#171D30] hover:bg-[#DEE3FF] transition-colors cursor-pointer"
              >
                <span>Open your vault</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </MagneticButton>
            </div>
          </div>

          <div className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-[#DEE3FF]/80">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="LOK top"
            >
              <LokBrandLogo size="sm" surface="dark" />
            </a>

            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('lock')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="hover:text-white transition-colors cursor-pointer"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() =>
                  document.getElementById('privacy')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="hover:text-white transition-colors cursor-pointer"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() =>
                  document.getElementById('keep')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="hover:text-white transition-colors cursor-pointer"
              >
                How it works
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/auth')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
