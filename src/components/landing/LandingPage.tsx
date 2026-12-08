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
  Lock,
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
import { EditorialFooter } from './EditorialFooter';
import {
  HandDrawnKeySVG,
  HeroSketchbookSVG,
  MagnifyingGlassSVG,
  OrangeUnderlineSVG,
} from './SketchIllustrations';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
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

function toBase64Short(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [hoveredOrganize, setHoveredOrganize] = useState<string | null>(null);
  const [keepQuery, setKeepQuery] = useState('Find my GitHub login');
  const [encryptionDrawerOpen, setEncryptionDrawerOpen] = useState(false);
  const [phoneQuery, setPhoneQuery] = useState('');

  // Live in-browser Web Crypto preview (never transmitted or saved)
  const [demoSecret, setDemoSecret] = useState('studio-token-demo');
  const [demoSealed, setDemoSealed] = useState<{ iv: string; cipher: string }>({
    iv: 'pending...',
    cipher: 'pending...',
  });

  useEffect(() => {
    let active = true;
    async function sealDemo() {
      if (typeof window === 'undefined' || !window.crypto?.subtle) return;
      try {
        const key = await window.crypto.subtle.generateKey(
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt']
        );
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(demoSecret || 'empty');
        const cipherBuf = await window.crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          encoded
        );
        if (!active) return;
        setDemoSealed({
          iv: toBase64Short(iv),
          cipher: toBase64Short(new Uint8Array(cipherBuf)),
        });
      } catch {
        // Ignore if subtle crypto unavailable
      }
    }
    sealDemo();
    return () => {
      active = false;
    };
  }, [demoSecret]);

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
          y: 22,
          opacity: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });

      gsap.utils.toArray<SVGPathElement>('.organize-curve, .spine-draw').forEach((path, idx) => {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          duration: 1.05,
          delay: (idx % 4) * 0.1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: path,
            start: 'top 84%',
            once: true,
          },
        });
      });

      // Subtle scroll-linked float on overlapping sketchbook illustrations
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
    <div ref={rootRef} className="min-h-screen bg-[#F6F7FA] text-[#171D30]">
      {/* Discreet integrated brand presence directly on the paper-white canvas (no navbar) */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-7 lg:px-8">
        <a
          href="/"
          onClick={(e) => handleSpaLink(e, '/')}
          aria-label="LOK home"
          className="inline-block"
        >
          <LokBrandLogo size="sm" surface="light" />
        </a>
        <a
          href={openVaultTarget}
          onClick={(e) => handleSpaLink(e, openVaultTarget)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171D30] hover:text-[#304DA8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Open vault</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </header>

      <main>
      {/* Opening Asymmetric Sketchbook Composition */}
      <section id="hero-canvas" className="relative pt-10 pb-12 sm:pt-14 sm:pb-16">
        <div className="mx-auto w-full max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
                Your personal password manager
              </p>

              <h1 className="font-serif text-[3.4rem] leading-[0.95] tracking-[-0.02em] sm:text-[4.6rem] lg:text-[5.25rem] text-[#171D30]">
                <MaskedHeadline>Lock.</MaskedHeadline>
                <MaskedHeadline delay={0.08}>Organize.</MaskedHeadline>
                <span className="relative inline-block">
                  <MaskedHeadline delay={0.16}>
                    <em className="italic text-[#304DA8] font-serif">Keep.</em>
                  </MaskedHeadline>
                  <OrangeUnderlineSVG className="mt-1 w-36 sm:w-44" />
                </span>
              </h1>

              <p className="max-w-md text-[15px] leading-relaxed text-[#5E657A]">
                One quiet place for every password, private note, API key, and recovery code—encrypted
                in your browser before anything reaches the cloud.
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
                  onClick={() =>
                    document.getElementById('encryption-flow')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#304DA8] hover:text-[#18213B] transition-colors cursor-pointer"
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

      {/* Organic curved ink bridge flowing seamlessly into the soft periwinkle encryption studio */}
      <section
        id="encryption-flow"
        className="relative bg-[#DEE3FF] pt-16 pb-16 sm:pt-20 sm:pb-20 text-[#171D30]"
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
            fill="#DEE3FF"
          />
          <path
            d="M0 44 C 360 4, 920 56, 1440 14"
            stroke="#304DA8"
            strokeWidth="1.5"
            opacity="0.35"
            className="spine-draw"
          />
        </svg>

        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5 flex justify-center sketch-reveal">
              <HandDrawnKeySVG className="w-full max-w-[380px] h-auto" />
            </div>

            <div className="lg:col-span-7 space-y-6 sketch-reveal">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                CLIENT-SIDE SEALING
              </p>

              <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.9rem] tracking-[-0.02em]">
                Everything private, sealed before leaving your tab.
              </h2>

              <p className="max-w-lg text-[15px] leading-relaxed text-[#171D30]/80">
                Your vault passphrase never crosses the network. Try typing any sample note below to
                watch real <span className="font-mono text-xs">AES-256-GCM</span> browser encryption
                seal it locally into ciphertext:
              </p>

              {/* Interactive live Web Crypto demonstration (zero fake data, genuine SubtleCrypto output) */}
              <div className="max-w-lg space-y-4 pt-1 border-t border-[#171D30]/12">
                <div className="pt-4">
                  <label
                    htmlFor="live-crypto-input"
                    className="block text-[11px] font-medium text-[#304DA8]"
                  >
                    Sample plaintext (stays inside this browser tab)
                  </label>
                  <div className="mt-1 flex items-center gap-2 border-b-2 border-[#304DA8]/65 pb-2 focus-within:border-[#18213B]">
                    <Lock className="h-3.5 w-3.5 text-[#304DA8] shrink-0" aria-hidden="true" />
                    <input
                      id="live-crypto-input"
                      type="text"
                      value={demoSecret}
                      onChange={(e) => setDemoSecret(e.target.value)}
                      placeholder="Type a secret to encrypt..."
                      className="w-full bg-transparent font-mono text-sm text-[#171D30] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs font-mono">
                  <div className="sm:col-span-4 border-b border-[#171D30]/15 pb-2">
                    <span className="block font-sans text-[10px] uppercase tracking-wider text-[#5E657A]">
                      Random 96-bit IV
                    </span>
                    <span className="mt-0.5 block truncate text-[#171D30]">{demoSealed.iv}</span>
                  </div>
                  <div className="sm:col-span-8 border-b border-[#171D30]/15 pb-2">
                    <span className="block font-sans text-[10px] uppercase tracking-wider text-[#5E657A]">
                      AES-256-GCM Ciphertext sent to cloud
                    </span>
                    <span className="mt-0.5 block truncate text-[#304DA8]">{demoSealed.cipher}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flowing Editorial Organize Stream (#F6F7FA) */}
      <section id="organize" className="bg-[#F6F7FA] py-16 sm:py-20 text-[#171D30]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end sketch-reveal">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
                ORGANIZED WITHOUT CLUTTER
              </p>
              <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.8rem] tracking-[-0.02em]">
                A little less chaos.
              </h2>
            </div>
            <p className="lg:col-span-5 text-[15px] leading-relaxed text-[#5E657A]">
              Work logins, developer API keys, Wi-Fi passwords, and private notes settle cleanly
              into encrypted collections.
            </p>
          </div>

          <div className="mt-12 sketch-reveal">
            <div className="grid grid-cols-1 md:grid-cols-[190px_1fr_140px] items-center gap-6">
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

              <div className="hidden md:flex flex-col space-y-9">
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
        </div>
      </section>

      {/* Combined Warm Peach Discovery + Handheld Companion Asymmetric Composition */}
      <section className="relative bg-[#FCE0CC] py-16 sm:py-22 text-[#171D30]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
            {/* Left: Natural-language search demo + magnifying lens */}
            <div className="lg:col-span-7 space-y-6 sketch-reveal">
              <div className="flex flex-col sm:flex-row sm:items-end gap-6">
                <div className="space-y-4">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5E657A]">
                    INSTANT LOCAL SEARCH
                  </p>
                  <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.9rem] tracking-[-0.02em]">
                    Find it.
                    <br />
                    Just like that.
                  </h2>
                </div>
                <MagnifyingGlassSVG found className="w-40 sm:w-44 h-auto shrink-0" />
              </div>

              <p className="max-w-md text-[15px] leading-relaxed text-[#171D30]/80">
                Press <span className="font-mono text-xs text-[#171D30]">⌘K</span> anytime inside your
                vault. Plain-language queries match decrypted items strictly inside browser memory.
              </p>

              <div className="max-w-md space-y-3 pt-1">
                <div className="flex items-center gap-2.5 border-b border-[#171D30]/35 pb-2 focus-within:border-[#304DA8]">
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

            {/* Right: Interactive Mobile Companion Phone Frame */}
            <div className="lg:col-span-5 flex flex-col items-center lg:items-end sketch-reveal">
              <div className="w-[272px] rounded-[34px] border-[6px] border-[#18213B] bg-[#F6F7FA] p-3.5 shadow-[0_22px_50px_rgba(24,33,59,0.16)]">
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
                      placeholder="Filter mobile preview"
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
              <p className="mt-3 text-[11px] text-[#5E657A]">
                Responsive on desktop, tablet, and phone
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Midnight Privacy Architecture Band (#18213B) */}
      <section id="privacy" className="bg-[#18213B] py-16 sm:py-22 text-[#F6F7FA]">
        <div className="mx-auto max-w-6xl px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6 sketch-reveal">
              <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#DEE3FF]/65">
                TWO-LAYER ACCESS MODEL
              </p>

              <h2 className="font-serif text-[2.9rem] leading-[0.98] sm:text-[3.9rem] tracking-[-0.02em] text-[#F6F7FA]">
                Your vault.
                <br />
                Your key.
              </h2>

              <p className="max-w-md text-[15px] leading-relaxed text-[#DEE3FF]/78">
                Sign in with Google or GitHub. Unlock your vault separately with a passphrase that
                never leaves your browser.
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

                <button
                  type="button"
                  onClick={() => setEncryptionDrawerOpen((v) => !v)}
                  aria-expanded={encryptionDrawerOpen}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#DEE3FF] hover:text-[#E77A48] transition-colors cursor-pointer"
                >
                  <span>{encryptionDrawerOpen ? 'Hide details' : 'Learn about encryption'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 sketch-reveal">
              <div className="relative pl-12 space-y-9 max-w-md lg:ml-auto">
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
                    <p className="mt-0.5 text-sm text-[#DEE3FF]/70">Google or GitHub via PKCE</p>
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
                <div className="font-medium text-[#F6F7FA]">Row Level Security boundary</div>
                <p className="mt-1 leading-relaxed">
                  Your vault passphrase never leaves your browser. PostgreSQL RLS enforces strict
                  per-user isolation on ciphertext rows.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
      </main>

      {/* Redesigned Cinematic Paper-White Editorial Footer with Giant Pure-Black LOK */}
      <EditorialFooter
        onNavigate={onNavigate}
        onOpenCookiePreferences={onOpenCookiePreferences}
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
};
