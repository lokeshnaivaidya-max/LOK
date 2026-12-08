import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Expand,
  KeyRound,
  Lock,
  Minimize2,
  Search,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { CustomCollection, VaultItem } from '../../types/vault';
import { createInteractivePreviewSeed } from '../../lib/vault/previewSeed';
import { smartSearchVault } from '../../lib/search/smartSearch';
import { generateCipherPreview } from '../../lib/crypto/vaultCrypto';
import { DEFAULT_GENERATOR_OPTIONS, generateSecret } from '../../lib/crypto/passwordGenerator';
import { LokWordmark, ServiceMonogramBadge } from '../branding/LokLogo';
import { MagneticButton, MaskedHeadline } from '../motion/MotionPrimitives';
import { VaultDashboard } from '../vault/VaultDashboard';
import { LandingNav } from './LandingNav';
import { HeroVaultStage } from './HeroVaultStage';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onNavigate: (to: string) => void;
  isAuthenticated: boolean;
  autostartDemo?: boolean;
}

const FAQ_ITEMS = [
  {
    q: 'What happens if I forget my vault passphrase?',
    a: 'LOK derives your wrapping key locally from your vault passphrase and never transmits the passphrase or unwrapped vault key to any server. Because there are no recovery backdoors, losing your vault passphrase means encrypted records cannot be decrypted—always export an encrypted backup and store your passphrase safely offline.',
  },
  {
    q: 'Why does LOK require both OAuth sign-in and a vault passphrase?',
    a: 'Google, GitHub, or Apple OAuth authenticates your identity with Supabase so you can access your encrypted rows. Your separate vault passphrase derives the client-side key that unwraps your Vault Encryption Key in browser memory. OAuth alone can never read your passwords.',
  },
  {
    q: 'How does smart local search work without sending queries to a server?',
    a: 'Once your vault is unlocked in memory, LOK indexes titles, categories, tags, usernames, and domain aliases directly in your browser. Natural queries like "Find my GitHub credentials" or "Show Wi-Fi passwords" are parsed locally with zero network requests.',
  },
  {
    q: 'Why does LOK omit payment card CVV fields?',
    a: 'To reduce blast radius and align with safer personal credential hygiene, LOK stores cardholder name, masked/encrypted card numbers, and expiration dates, while intentionally omitting CVV security codes.',
  },
  {
    q: 'Can I sync across multiple devices and export encrypted backups?',
    a: 'Yes. Encrypted ciphertext records and versioned key-wrapping metadata sync via Supabase PostgreSQL protected by Row Level Security. You can also export and import self-contained AES-256-GCM encrypted backup files at any time.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  isAuthenticated,
  autostartDemo = false,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);

  // Interactive Workspace Preview state (ephemeral in-memory)
  const initialSeed = useMemo(() => createInteractivePreviewSeed(), []);
  const [previewItems, setPreviewItems] = useState<VaultItem[]>(initialSeed.items);
  const [previewCollections, setPreviewCollections] = useState<CustomCollection[]>(
    initialSeed.collections
  );
  const [expandedDemo, setExpandedDemo] = useState(autostartDemo);

  // Live Smart Search spotlight state
  const [spotlightQuery, setSpotlightQuery] = useState('Find my GitHub credentials');
  const spotlightMatches = useMemo(
    () => smartSearchVault(previewItems, spotlightQuery).slice(0, 3),
    [previewItems, spotlightQuery]
  );

  // Live Web Crypto Encryption Proof state
  const [cipherInput, setCipherInput] = useState('Cedar-Lantern-42-Quartz');
  const [cipherOutput, setCipherOutput] = useState<{
    iv: string;
    ciphertext: string;
    keyFingerprint: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    generateCipherPreview(cipherInput || ' ')
      .then((res) => {
        if (active) setCipherOutput(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cipherInput]);

  // FAQ accordion state
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // GSAP scroll-driven reveals (respecting prefers-reduced-motion)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-story-section]').forEach((section) => {
        gsap.from(section, {
          y: 28,
          opacity: 0,
          duration: 0.75,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: section,
            start: 'top 84%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const handleSavePreviewItem = (saved: VaultItem) => {
    setPreviewItems((prev) => {
      const idx = prev.findIndex((i) => i.id === saved.id);
      if (idx === -1) return [saved, ...prev];
      const next = [...prev];
      next[idx] = { ...saved, revision: prev[idx].revision + 1 };
      return next;
    });
  };

  const handleDeletePreviewItem = (id: string) => {
    setPreviewItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleCreatePreviewCollection = (name: string) => {
    const now = new Date().toISOString();
    setPreviewCollections((prev) => [
      ...prev,
      {
        id: globalThis.crypto.randomUUID(),
        name,
        accent: 'sage',
        createdAt: now,
        updatedAt: now,
        revision: 1,
      },
    ]);
  };

  const handleResetPreview = () => {
    const fresh = createInteractivePreviewSeed();
    setPreviewItems(fresh.items);
    setPreviewCollections(fresh.collections);
  };

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-[#F5F3E9] dark:bg-[#101110] text-[#191919] dark:text-[#F4F4F0]"
    >
      <LandingNav onNavigate={onNavigate} isAuthenticated={isAuthenticated} />

      <main>
        {/* HERO SECTION */}
        <section className="mx-auto max-w-6xl px-6 pt-10 pb-16 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <h1 className="font-serif text-[clamp(3.25rem,6vw,5.25rem)] leading-[0.94] tracking-[-0.02em] text-[#191919] dark:text-[#F4F4F0]">
                  <MaskedHeadline>LOK</MaskedHeadline>
                </h1>
                <p className="font-serif italic text-[clamp(1.75rem,3vw,2.5rem)] leading-tight text-[#191919]/90 dark:text-[#B8C9B7]">
                  <MaskedHeadline delay={0.1}>Lock. Organize. Keep.</MaskedHeadline>
                </p>
              </div>

              <p className="max-w-lg text-base sm:text-lg leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                A personal vault for your passwords, private notes, and everything important.
                Encrypted locally in your browser before a single byte touches the cloud.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <MagneticButton
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#191919] dark:bg-[#B8C9B7] px-6 py-3 text-sm font-medium text-[#F5F3E9] dark:text-[#101110] cursor-pointer"
                >
                  <span>Open your vault</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </MagneticButton>
                <a
                  href="#demo"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] px-5 py-3 text-sm font-medium text-[#191919] dark:text-[#F4F4F0] hover:border-[#191919]/35 dark:hover:border-[#B8C9B7]/45 transition-colors"
                >
                  <span>Explore LOK</span>
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-2.5 text-xs text-[#777B72] dark:text-[#A4AAA1]">
                <span>AES-256-GCM Client Encryption</span>
                <span aria-hidden="true">·</span>
                <span>PBKDF2-SHA256</span>
                <span aria-hidden="true">·</span>
                <span>Zero-Knowledge Passphrase</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroVaultStage />
            </div>
          </div>
        </section>

        {/* INTERACTIVE PRODUCT DEMONSTRATION */}
        <section
          id="demo"
          data-story-section
          className="mx-auto max-w-6xl px-6 py-12 lg:py-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                Interactive Product Demonstration
              </p>
              <h2 className="mt-1 font-serif text-3xl sm:text-4xl text-balance">
                Experience the three-panel vault workspace
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
                Ephemeral local session · Not connected to any database
              </span>
              <button
                type="button"
                onClick={() => setExpandedDemo((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#191919]/15 dark:border-[#F4F4F0]/15 bg-[#FDFCF8] dark:bg-[#191B19] px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                {expandedDemo ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Standard View</span>
                  </>
                ) : (
                  <>
                    <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Expand Workspace</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="h-[660px] overflow-hidden rounded-2xl border border-[#191919]/14 dark:border-[#F4F4F0]/14 shadow-xl flex flex-col">
            <div className="flex-1 min-h-0">
              <VaultDashboard
                items={previewItems}
                collections={previewCollections}
                preferences={{
                  theme: 'system',
                  autoLockMinutes: 10,
                  revealDurationSeconds: 20,
                  clipboardClearSeconds: 30,
                }}
                syncStatus="synced"
                userDisplay={{
                  name: 'Preview Session',
                  providerLabel: 'Local in-memory demonstration',
                }}
                isPreviewMode
                onSaveItem={handleSavePreviewItem}
                onDeleteItemPermanently={handleDeletePreviewItem}
                onCreateCollection={handleCreatePreviewCollection}
                onLockVault={handleResetPreview}
                onOpenSettings={() => onNavigate('/auth')}
              />
            </div>
          </div>
        </section>

        {/* SECTION 01: CREDENTIAL ORGANIZATION & LOCAL VAULT SEARCH */}
        <section
          id="features"
          data-story-section
          className="mx-auto max-w-6xl px-6 py-16 lg:py-24 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                01. Organize & Search Locally
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl leading-tight text-balance">
                Every credential type, indexed strictly in memory.
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                From logins and developer API keys to Wi-Fi networks, campus portals, and custom
                collections—ask in plain language and jump straight to the entry without exposing
                its secret or sending a single search query off your device.
              </p>

              <div className="space-y-2 pt-2">
                <div className="text-xs text-[#777B72] dark:text-[#A4AAA1]">
                  Test a local intent query:
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Find my GitHub credentials',
                    'Show my Instagram password',
                    'Find Wi-Fi passwords',
                    'Show developer API keys',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setSpotlightQuery(q)}
                      className={`rounded-lg border px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                        spotlightQuery === q
                          ? 'border-[#191919] bg-[#191919] text-[#F5F3E9] dark:border-[#B8C9B7] dark:bg-[#B8C9B7] dark:text-[#101110]'
                          : 'border-[#191919]/12 dark:border-[#F4F4F0]/14 bg-[#FDFCF8] dark:bg-[#191B19]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-5 space-y-4">
              <div className="flex items-center gap-3 border-b border-[#191919]/10 dark:border-[#F4F4F0]/10 pb-3">
                <Search className="h-4 w-4 text-[#777B72] dark:text-[#A4AAA1]" aria-hidden="true" />
                <input
                  type="text"
                  value={spotlightQuery}
                  onChange={(e) => setSpotlightQuery(e.target.value)}
                  aria-label="Live local search demonstration"
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
                <span className="font-mono text-[11px] text-[#777B72] dark:text-[#A4AAA1] shrink-0">
                  Local index
                </span>
              </div>

              <div className="divide-y divide-[#191919]/8 dark:divide-[#F4F4F0]/8">
                {spotlightMatches.map(({ item, matchedIntent }) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ServiceMonogramBadge
                        title={item.title}
                        category={item.category}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{item.title}</div>
                        <div className="text-xs text-[#777B72] dark:text-[#A4AAA1] truncate">
                          {item.email || item.username || item.wifiSsid}
                          {matchedIntent ? ` · ${matchedIntent}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#777B72] dark:text-[#A4AAA1] shrink-0">
                      ••••••••••••
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 02: LIVE CRYPTOGRAPHIC GENERATOR & AES-256-GCM PROOF */}
        <section
          id="security"
          data-story-section
          className="mx-auto max-w-6xl px-6 py-16 lg:py-24 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1 rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                  Live Browser Web Crypto AES-256-GCM
                </span>
                <button
                  type="button"
                  onClick={() => setCipherInput(generateSecret(DEFAULT_GENERATOR_OPTIONS))}
                  className="rounded-lg border border-[#191919]/14 dark:border-[#F4F4F0]/14 px-3 py-1 text-xs font-medium hover:bg-[#191919]/5 dark:hover:bg-[#F4F4F0]/5 cursor-pointer"
                >
                  Generate Cryptographic Secret
                </button>
              </div>

              <div>
                <label
                  htmlFor="live-cipher-input"
                  className="block text-xs text-[#777B72] dark:text-[#A4AAA1] mb-1.5"
                >
                  Plaintext input (stays inside your browser)
                </label>
                <input
                  id="live-cipher-input"
                  type="text"
                  value={cipherInput}
                  onChange={(e) => setCipherInput(e.target.value)}
                  className="w-full rounded-xl border border-[#191919]/14 dark:border-[#F4F4F0]/14 bg-[#F5F3E9]/70 dark:bg-[#101110] px-3.5 py-2.5 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-[#191919] dark:focus:ring-[#B8C9B7]"
                />
              </div>

              {cipherOutput && (
                <div className="space-y-3 rounded-xl border border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#F5F3E9]/60 dark:bg-[#101110]/70 p-4 font-mono text-xs">
                  <div>
                    <div className="text-[11px] text-[#777B72] dark:text-[#A4AAA1]">
                      96-bit Random IV
                    </div>
                    <div className="mt-0.5 break-all">{cipherOutput.iv}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#777B72] dark:text-[#A4AAA1]">
                      AES-256-GCM Authenticated Ciphertext
                    </div>
                    <div className="mt-0.5 break-all text-[#191919] dark:text-[#B8C9B7]">
                      {cipherOutput.ciphertext}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#777B72] dark:text-[#A4AAA1]">
                      Ephemeral Key SHA-256 Fingerprint
                    </div>
                    <div className="mt-0.5">{cipherOutput.keyFingerprint}</div>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
              <p className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
                02. Privacy & Cryptography
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl leading-tight text-balance">
                Zero-knowledge by design, verified by standard Web Crypto.
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                Every credential generates a fresh 96-bit initialization vector and binds its
                ciphertext to your account and record ID using authenticated additional data.
                Supabase stores only opaque ciphertext rows protected by Row Level Security.
              </p>
              <ul className="space-y-2 text-sm text-[#191919] dark:text-[#F4F4F0]">
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#6A8E68] dark:text-[#B8C9B7] shrink-0" />
                  <span>Unbiased cryptographic password & passphrase generation</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <KeyRound className="h-4 w-4 text-[#6A8E68] dark:text-[#B8C9B7] shrink-0" />
                  <span>Passphrase-wrapped 256-bit Vault Encryption Key</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-[#6A8E68] dark:text-[#B8C9B7] shrink-0" />
                  <span>Automatic vault lock and reveal timeout</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* SECTION 03: HOW IT WORKS & CROSS-DEVICE SYNC */}
        <section
          id="how-it-works"
          data-story-section
          className="mx-auto max-w-6xl px-6 py-16 lg:py-24 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10"
        >
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
              03. How LOK Works Across Devices
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl text-balance">
              Two distinct layers of protection from sign-in to storage.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-3">
              <div className="font-mono text-xs text-[#777B72] dark:text-[#A4AAA1]">01</div>
              <h3 className="font-serif text-2xl">Authenticate with OAuth</h3>
              <p className="text-sm leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                Sign in with Google, GitHub, or Apple via Supabase Auth PKCE. OAuth identifies your
                account for cloud sync—it never decrypts your secrets.
              </p>
            </div>

            <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-3">
              <div className="font-mono text-xs text-[#777B72] dark:text-[#A4AAA1]">02</div>
              <h3 className="font-serif text-2xl">Unlock with Your Passphrase</h3>
              <p className="text-sm leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                Your vault passphrase derives a wrapping key using 600,000 PBKDF2-SHA256 iterations
                to unwrap your 256-bit Vault Encryption Key strictly in memory.
              </p>
            </div>

            <div className="rounded-2xl border border-[#191919]/12 dark:border-[#F4F4F0]/12 bg-[#FDFCF8] dark:bg-[#191B19] p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#777B72] dark:text-[#A4AAA1]">03</span>
                <Smartphone className="h-4 w-4 text-[#777B72] dark:text-[#A4AAA1]" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-2xl">Sync Across Devices</h3>
              <p className="text-sm leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                Revision-checked ciphertext rows synchronize across desktop, tablet, and phone with
                conflict protection and encrypted local backup portability.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 04: FREQUENTLY ASKED QUESTIONS */}
        <section
          data-story-section
          className="mx-auto max-w-4xl px-6 py-16 lg:py-24 border-t border-[#191919]/10 dark:border-[#F4F4F0]/10"
        >
          <div className="mb-10">
            <p className="text-xs font-medium text-[#777B72] dark:text-[#A4AAA1]">
              04. Frequently Asked Questions
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl">
              Clear answers on security and limitations.
            </h2>
          </div>

          <div className="divide-y divide-[#191919]/12 dark:divide-[#F4F4F0]/12 border-y border-[#191919]/12 dark:border-[#F4F4F0]/12">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-base font-medium cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 pr-8 text-sm leading-relaxed text-[#777B72] dark:text-[#A4AAA1]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-[#191919]/10 dark:border-[#F4F4F0]/10 bg-[#FDFCF8] dark:bg-[#141614] py-12">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-start sm:items-center justify-between gap-6 px-6">
          <LokWordmark size="sm" showCaption />
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#777B72] dark:text-[#A4AAA1]">
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/#features');
              }}
              className="hover:text-[#191919] dark:hover:text-[#F4F4F0]"
            >
              Features
            </a>
            <a
              href="#security"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/#security');
              }}
              className="hover:text-[#191919] dark:hover:text-[#F4F4F0]"
            >
              Security
            </a>
            <a
              href="#how-it-works"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/#how-it-works');
              }}
              className="hover:text-[#191919] dark:hover:text-[#F4F4F0]"
            >
              How it works
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/auth')}
              className="hover:text-[#191919] dark:hover:text-[#F4F4F0] cursor-pointer"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>

      {expandedDemo && (
        <div
          className="fixed inset-3 z-50 overflow-hidden rounded-2xl border border-[#191919]/20 dark:border-[#F4F4F0]/20 shadow-2xl flex flex-col bg-[#F5F3E9] dark:bg-[#101110]"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Interactive Workspace Preview"
        >
          <div className="flex items-center justify-between bg-[#191919] px-4 py-2 text-xs text-[#F5F3E9]">
            <span>Interactive Workspace Preview (In-Memory Sandbox)</span>
            <button
              type="button"
              onClick={() => setExpandedDemo(false)}
              className="rounded border border-[#F5F3E9]/25 px-2.5 py-0.5 hover:bg-[#F5F3E9]/10 cursor-pointer"
            >
              Exit Expanded View
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <VaultDashboard
              items={previewItems}
              collections={previewCollections}
              preferences={{
                theme: 'system',
                autoLockMinutes: 10,
                revealDurationSeconds: 20,
                clipboardClearSeconds: 30,
              }}
              syncStatus="synced"
              userDisplay={{
                name: 'Preview Session',
                providerLabel: 'Local in-memory demonstration',
              }}
              isPreviewMode
              onSaveItem={handleSavePreviewItem}
              onDeleteItemPermanently={handleDeletePreviewItem}
              onCreateCollection={handleCreatePreviewCollection}
              onLockVault={handleResetPreview}
              onOpenSettings={() => {
                setExpandedDemo(false);
                onNavigate('/auth');
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
