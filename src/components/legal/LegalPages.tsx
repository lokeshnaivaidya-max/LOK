import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Check, Copy, Mail, ShieldAlert } from 'lucide-react';
import type { CookieConsentState } from '../../lib/privacy/cookieConsent';
import {
  ACCEPTABLE_USE_DOCUMENT,
  DISCLAIMER_DOCUMENT,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_UPDATED_DATE,
  PRIVACY_DOCUMENT,
  TERMS_DOCUMENT,
  type LegalDocumentSpec,
} from '../../lib/legal/legalContent';
import { LokBrandLogo } from '../branding/LokLogo';
import { EditorialFooter } from '../landing/EditorialFooter';
import { OrangeUnderlineSVG } from '../landing/SketchIllustrations';
import { CookiePreferencesPanel } from '../privacy/CookiePreferences';

export type LegalPageKind =
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'disclaimer'
  | 'acceptable-use'
  | 'security'
  | 'contact';

interface LegalPageViewProps {
  kind: LegalPageKind;
  isAuthenticated: boolean;
  cookieConsent: CookieConsentState;
  onSaveCookieConsent: (functional: boolean) => void;
  onOpenCookieModal: () => void;
  onNavigate: (to: string) => void;
}

const SecuritySections = [
  {
    id: 'kdf-wrapping',
    number: '01',
    title: 'PBKDF2-SHA256, Key Wrapping & Recovery Kits',
    text: 'During onboarding, your browser generates a random 256-bit Vault Encryption Key (VEK) paired with a 128-bit salt. Your separate vault passphrase derives a wrapping key using 600,000 PBKDF2-HMAC-SHA256 iterations, and an optional 256-bit Personal Recovery Key derives an independent wrapping key via HKDF-SHA256 strictly inside browser memory before cloud synchronization.',
  },
  {
    id: 'aes-gcm-aad',
    number: '02',
    title: 'AES-256-GCM with Record AAD Binding',
    text: 'Every credential record (including per-entry password history) and custom collection is sealed individually using a fresh 96-bit random IV and Authenticated Additional Data (AAD) cryptographically binding ciphertext to its owning userId, recordType, and recordId.',
  },
  {
    id: 'mfa-and-rls',
    number: '03',
    title: 'AAL2 TOTP MFA, Row Level Security & OTP Safeguards',
    text: 'Supabase PostgreSQL enforces Row Level Security requiring auth.uid() = user_id AND AAL2 session satisfaction whenever TOTP MFA is enrolled. Server-side OTP challenges for recovery and permanent account deletion are stored strictly as short-lived HMAC-SHA256 digests with per-user cooldowns, 5-attempt lockout, and single-use consumption.',
  },
  {
    id: 'brand-and-breach-privacy',
    number: '04',
    title: 'Local Brand Recognition & K-Anonymity Checks',
    text: 'Service recognition and CSV/JSON imports run completely offline inside browser memory. Optional compromised-password scans send only the first 5 hex characters of a SHA-1 hash via Have I Been Pwned k-anonymity range queries with response padding enabled—never sending plaintext passwords or domains.',
  },
  {
    id: 'disclosure',
    number: '05',
    title: 'Responsible Vulnerability Disclosure',
    text: 'If you observe a potential security issue, notify us privately at lokvaultsafe@gmail.com with reproduction notes. Never run destructive testing against other users’ accounts and never include live secrets, OTPs, recovery keys, or passphrases in reports.',
  },
];

const LegalArticleLayout: React.FC<{
  doc: LegalDocumentSpec;
  onNavigate: (to: string) => void;
}> = ({ doc, onNavigate }) => {
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
      {/* Main editorial column */}
      <div className="lg:col-span-8 space-y-10">
        <header className="space-y-4 border-b border-[#171D30]/12 dark:border-white/14 pb-8">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
            {doc.kicker}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em]">
            {doc.title}
          </h1>
          <OrangeUnderlineSVG className="w-36" />
          <p className="text-[15px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">{doc.subtitle}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
            <span>
              Effective: <strong className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{doc.effectiveDate}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Last updated:{' '}
              <strong className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{doc.lastUpdated}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">lok-snowy.vercel.app</span>
          </div>
        </header>

        {/* Mobile inline Table of Contents */}
        <nav
          aria-label="Table of contents"
          className="lg:hidden border-b border-[#171D30]/10 dark:border-white/12 pb-6 space-y-2.5"
        >
          <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#5E657A] dark:text-[#A1A1AA]">
            Contents
          </p>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {doc.sections.map((sec) => (
              <li key={sec.id}>
                <button
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  className="text-left text-[#171D30]/80 dark:text-[#D4D4D8] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] cursor-pointer"
                >
                  <span className="font-mono text-[11px] text-[#5E657A] dark:text-[#A1A1AA] mr-1.5">
                    {sec.number}.
                  </span>
                  {sec.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* Numbered sections separated strictly by hairline dividers */}
        <section className="divide-y divide-[#171D30]/10 dark:divide-white/12">
          {doc.sections.map((sec) => (
            <div key={sec.id} id={sec.id} className="py-7 first:pt-2 space-y-3 scroll-mt-8">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-[#304DA8] dark:text-[#8FA6FF] shrink-0">{sec.number}</span>
                <h2 className="font-serif text-2xl sm:text-[1.75rem] leading-snug text-[#171D30] dark:text-[#F4F4F5]">
                  {sec.title}
                </h2>
              </div>
              <div className="space-y-3 pl-0 sm:pl-7 text-[15px] leading-[1.72] text-[#171D30]/88">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Jurisdiction & legal review note */}
        <div className="border-t border-[#171D30]/15 dark:border-white/16 pt-6 space-y-3">
          <p className="text-xs leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">{doc.legalReviewNote}</p>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <a
              href="mailto:lokvaultsafe@gmail.com"
              className="font-mono text-[#304DA8] dark:text-[#8FA6FF] hover:underline"
            >
              lokvaultsafe@gmail.com
            </a>
            <span aria-hidden="true" className="text-[#5E657A] dark:text-[#A1A1AA]">
              ·
            </span>
            <a
              href="/help"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('/help');
              }}
              className="text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
            >
              Help Center
            </a>
            <span aria-hidden="true" className="text-[#5E657A] dark:text-[#A1A1AA]">
              ·
            </span>
            <a
              href="/contact"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="text-[#304DA8] dark:text-[#8FA6FF] hover:underline cursor-pointer"
            >
              Support &amp; Contact
            </a>
            <span aria-hidden="true" className="text-[#5E657A] dark:text-[#A1A1AA]">
              ·
            </span>
            <a
              href="/"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('/');
              }}
              className="text-[#171D30] dark:text-[#F4F4F5] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] cursor-pointer"
            >
              Back to LOK
            </a>
          </div>
        </div>
      </div>

      {/* Desktop sticky Table of Contents */}
      <aside className="hidden lg:block lg:col-span-4">
        <div className="sticky top-10 border-t border-[#171D30]/12 dark:border-white/14 pt-5 space-y-4">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#5E657A] dark:text-[#A1A1AA]">
            Contents
          </p>
          <nav aria-label="Document sections" className="space-y-1.5">
            {doc.sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollToSection(sec.id)}
                className="flex w-full items-baseline gap-2.5 py-1 text-left text-xs text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] transition-colors cursor-pointer"
              >
                <span className="font-mono text-[10px] shrink-0">{sec.number}</span>
                <span className="truncate">{sec.title}</span>
              </button>
            ))}
          </nav>

          <div className="border-t border-[#171D30]/10 dark:border-white/12 pt-4 space-y-1.5 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
            <div>Related policies</div>
            <div className="flex flex-col items-start gap-1 text-[#304DA8] dark:text-[#8FA6FF]">
              {[
                { to: '/terms', label: 'Terms of Use' },
                { to: '/privacy', label: 'Privacy Policy' },
                { to: '/disclaimer', label: 'Disclaimer' },
                { to: '/acceptable-use', label: 'Acceptable Use Policy' },
                { to: '/security', label: 'Security Architecture' },
                { to: '/help', label: 'Help Center' },
              ].map((item) => (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onNavigate(item.to);
                  }}
                  className="hover:underline cursor-pointer"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};

export const LegalPageView: React.FC<LegalPageViewProps> = ({
  kind,
  isAuthenticated,
  cookieConsent,
  onSaveCookieConsent,
  onOpenCookieModal,
  onNavigate,
}) => {
  const reduce = useReducedMotion();
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopySupport = async () => {
    try {
      await navigator.clipboard?.writeText('lokvaultsafe@gmail.com');
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] dark:bg-[#060606] text-[#171D30] dark:text-[#F4F4F5] flex flex-col">
      {/* Minimal unboxed top bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-7 pb-4 lg:px-8">
        <div className="flex items-center gap-5">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('/');
            }}
            aria-label="LOK home"
            className="cursor-pointer"
          >
            <LokBrandLogo size="sm" surface="light" />
          </a>
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#171D30] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to LOK</span>
          </a>
        </div>

        <a
          href={isAuthenticated ? '/vault' : '/auth'}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigate(isAuthenticated ? '/vault' : '/auth');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#304DA8] dark:text-[#8FA6FF] hover:text-[#18213B] dark:hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <span>{isAuthenticated ? 'Open vault' : 'Sign in'}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-20 lg:px-8">
        <motion.article
          key={kind}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        >
          {kind === 'terms' && <LegalArticleLayout doc={TERMS_DOCUMENT} onNavigate={onNavigate} />}
          {kind === 'privacy' && (
            <LegalArticleLayout doc={PRIVACY_DOCUMENT} onNavigate={onNavigate} />
          )}
          {kind === 'disclaimer' && (
            <LegalArticleLayout doc={DISCLAIMER_DOCUMENT} onNavigate={onNavigate} />
          )}
          {kind === 'acceptable-use' && (
            <LegalArticleLayout doc={ACCEPTABLE_USE_DOCUMENT} onNavigate={onNavigate} />
          )}

          {kind === 'cookies' && (
            <div className="max-w-3xl space-y-12">
              <header className="space-y-4 border-b border-[#171D30]/12 dark:border-white/14 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                  COOKIE POLICY & BROWSER STORAGE
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em]">
                  Transparent browser storage.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
                <p className="text-[15px] leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                  What LOK actually stores inside your browser—and the advertising and tracking
                  cookies it refuses to load.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
                  <span>
                    Effective: <strong className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{LEGAL_EFFECTIVE_DATE}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Last updated: <strong className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{LEGAL_UPDATED_DATE}</strong>
                  </span>
                </div>
              </header>

              <section className="space-y-8 text-[15px] leading-relaxed text-[#171D30]/88">
                <div className="space-y-2 border-b border-[#171D30]/10 dark:border-white/12 pb-6">
                  <h2 className="font-serif text-2xl text-[#171D30] dark:text-[#F4F4F5]">
                    01. Essential Authentication, Security & Preferences
                  </h2>
                  <p className="text-sm text-[#5E657A] dark:text-[#A1A1AA]">
                    LOK runs no third-party analytics SDKs, behavioral beacons, or advertising
                    cookies. Browser storage is confined strictly to Supabase OAuth/PKCE session
                    tokens, theme state, and your consent choices.
                  </p>
                </div>

                <div className="divide-y divide-[#171D30]/10 dark:divide-white/12 border-t border-b border-[#171D30]/10 dark:border-white/12 text-xs">
                  <div className="grid grid-cols-12 gap-3 py-3.5 font-medium text-[#5E657A] dark:text-[#A1A1AA]">
                    <div className="col-span-4">Storage key</div>
                    <div className="col-span-3">Category</div>
                    <div className="col-span-5">Purpose</div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30] dark:text-[#F4F4F5] break-all">sb-*-auth-token</div>
                    <div className="col-span-3 text-[#304DA8] dark:text-[#8FA6FF]">Strictly necessary</div>
                    <div className="col-span-5 text-[#5E657A] dark:text-[#A1A1AA]">
                      Supabase PKCE OAuth verifier and active user authentication session.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30] dark:text-[#F4F4F5]">lok-theme-preference</div>
                    <div className="col-span-3 text-[#304DA8] dark:text-[#8FA6FF]">Strictly necessary</div>
                    <div className="col-span-5 text-[#5E657A] dark:text-[#A1A1AA]">
                      Prevents flash of unstyled theme on page reload.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30] dark:text-[#F4F4F5]">lok-cookie-consent-v1</div>
                    <div className="col-span-3 text-[#304DA8] dark:text-[#8FA6FF]">Strictly necessary</div>
                    <div className="col-span-5 text-[#5E657A] dark:text-[#A1A1AA]">
                      Records your consent choices below.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30] dark:text-[#F4F4F5]">lok-optional-ui-pref</div>
                    <div className="col-span-3 text-[#171D30] dark:text-[#F4F4F5]">Functional</div>
                    <div className="col-span-5 text-[#5E657A] dark:text-[#A1A1AA]">
                      Optional local UI convenience preference (only saved if opted in).
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <h2 className="font-serif text-3xl text-[#171D30] dark:text-[#F4F4F5]">
                    02. Manage your preferences
                  </h2>
                  <p className="text-sm text-[#5E657A] dark:text-[#A1A1AA]">
                    Optional analytics and marketing cookies are not implemented on LOK. Updating
                    functional storage never signs you out or touches PKCE OAuth verification keys.
                  </p>
                  <CookiePreferencesPanel
                    consent={cookieConsent}
                    onSave={onSaveCookieConsent}
                  />
                </div>
              </section>
            </div>
          )}

          {kind === 'security' && (
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-8 space-y-10">
                <header className="space-y-4 border-b border-[#171D30]/12 dark:border-white/14 pb-8">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                    SECURITY ARCHITECTURE
                  </p>
                  <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em]">
                    Designed around browser-side trust boundaries.
                  </h1>
                  <OrangeUnderlineSVG className="w-36" />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E657A] dark:text-[#A1A1AA]">
                    <span>
                      Effective: <strong className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{LEGAL_EFFECTIVE_DATE}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Last updated: <strong className="font-medium text-[#171D30] dark:text-[#F4F4F5]">{LEGAL_UPDATED_DATE}</strong>
                    </span>
                  </div>
                </header>

                <section className="divide-y divide-[#171D30]/10 dark:divide-white/12">
                  {SecuritySections.map((sec) => (
                    <div key={sec.id} id={sec.id} className="py-7 first:pt-2 space-y-3 scroll-mt-8">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs text-[#304DA8] dark:text-[#8FA6FF]">{sec.number}</span>
                        <h2 className="font-serif text-2xl sm:text-[1.75rem] text-[#171D30] dark:text-[#F4F4F5]">
                          {sec.title}
                        </h2>
                      </div>
                      <p className="sm:pl-7 text-[15px] leading-[1.72] text-[#171D30]/88">
                        {sec.text}
                      </p>
                    </div>
                  ))}
                </section>
              </div>

              <aside className="hidden lg:block lg:col-span-4">
                <div className="sticky top-10 border-t border-[#171D30]/12 dark:border-white/14 pt-5 space-y-4">
                  <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#5E657A] dark:text-[#A1A1AA]">
                    Contents
                  </p>
                  <nav className="space-y-1.5">
                    {SecuritySections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() =>
                          document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className="flex w-full items-baseline gap-2.5 py-1 text-left text-xs text-[#5E657A] dark:text-[#A1A1AA] hover:text-[#304DA8] dark:hover:text-[#8FA6FF] cursor-pointer"
                      >
                        <span className="font-mono text-[10px]">{sec.number}</span>
                        <span>{sec.title}</span>
                      </button>
                    ))}
                  </nav>
                </div>
              </aside>
            </div>
          )}

          {kind === 'contact' && (
            <div className="max-w-3xl space-y-12">
              <header className="space-y-4 border-b border-[#171D30]/12 dark:border-white/14 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8] dark:text-[#8FA6FF]">
                  SUPPORT & CONTACT
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Reach the LOK team directly.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
              </header>

              <section id="help" className="space-y-8 scroll-mt-8">
                <div className="border-b border-[#171D30]/12 dark:border-white/14 pb-8 space-y-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#5E657A] dark:text-[#A1A1AA]">
                    Official Support & Transactional Address
                  </p>
                  <div className="font-mono text-xl sm:text-2xl text-[#171D30] dark:text-[#F4F4F5] break-all">
                    lokvaultsafe@gmail.com
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <a
                      href="mailto:lokvaultsafe@gmail.com?subject=LOK%20Support%20Inquiry"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] dark:bg-[#F4F4F5] px-5 py-2.5 text-xs font-medium text-[#F6F7FA] dark:text-[#060606] hover:bg-[#304DA8] dark:hover:bg-[#DEE3FF] transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Email support</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopySupport}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#171D30]/15 dark:border-white/16 px-4 py-2.5 text-xs font-medium text-[#171D30] dark:text-[#F4F4F5] hover:bg-white transition-colors cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#304DA8] dark:text-[#8FA6FF]" aria-hidden="true" />
                          <span>Email copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy address</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Security vulnerability reporting */}
                <div
                  id="security-report"
                  className="border-b border-[#171D30]/12 dark:border-white/14 pb-8 space-y-2 scroll-mt-8"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">
                    <ShieldAlert className="h-4 w-4 text-[#304DA8] dark:text-[#8FA6FF]" aria-hidden="true" />
                    <h2>Report a security vulnerability</h2>
                  </div>
                  <p className="text-sm leading-relaxed text-[#5E657A] dark:text-[#A1A1AA]">
                    Found a potential security weakness? Send clear reproduction details privately to{' '}
                    <a
                      href="mailto:lokvaultsafe@gmail.com?subject=LOK%20Security%20Vulnerability%20Report"
                      className="font-mono text-xs text-[#304DA8] dark:text-[#8FA6FF] hover:underline"
                    >
                      lokvaultsafe@gmail.com
                    </a>
                    . Do not run automated scanners or access other users’ data.
                  </p>
                </div>

                {/* Critical security warning */}
                <div className="bg-[#FCE0CC]/55 rounded-xl px-6 py-5 space-y-2 border border-[#E77A48]/25">
                  <h2 className="text-sm font-medium text-[#171D30] dark:text-[#F4F4F5]">
                    Never share secrets in support emails
                  </h2>
                  <p className="text-xs leading-relaxed text-[#171D30]/80 dark:text-[#D4D4D8]">
                    For your protection, <strong>never include passwords, API keys, one-time codes (OTPs),
                    your vault passphrase, or recovery codes</strong> when emailing{' '}
                    <span className="font-mono">lokvaultsafe@gmail.com</span>. LOK support cannot
                    recover a forgotten vault passphrase or inspect encrypted records.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-xs text-[#304DA8] dark:text-[#8FA6FF] pt-2">
                  {[
                    { to: '/help', label: 'Help Center' },
                    { to: '/security', label: 'Security architecture' },
                    { to: '/privacy', label: 'Privacy Policy' },
                    { to: '/disclaimer', label: 'Disclaimer' },
                    { to: '/acceptable-use', label: 'Acceptable Use Policy' },
                  ].map((item) => (
                    <a
                      key={item.to}
                      href={item.to}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        onNavigate(item.to);
                      }}
                      className="hover:underline cursor-pointer"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </section>
            </div>
          )}
        </motion.article>
      </main>

      <EditorialFooter
        onNavigate={onNavigate}
        onOpenCookiePreferences={onOpenCookieModal}
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
};
