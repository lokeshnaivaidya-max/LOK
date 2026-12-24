import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Check, Copy, Mail, ShieldAlert } from 'lucide-react';
import type {
  CookieConsentSelection,
  CookieConsentState,
} from '../../lib/privacy/cookieConsent';
import {
  ACCEPTABLE_USE_DOCUMENT,
  COPYRIGHT_DOCUMENT,
  DISCLAIMER_DOCUMENT,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_UPDATED_DATE,
  PRIVACY_DOCUMENT,
  TERMS_DOCUMENT,
  type LegalDocumentSpec,
} from '../../lib/legal/legalContent';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { EditorialFooter } from '../landing/EditorialFooter';
import { OrangeUnderlineSVG } from '../landing/SketchIllustrations';
import { SECURITY_WHITEPAPER_URL, PUBLIC_SOURCE_URL } from '../../lib/seo/home';
import { CookiePreferencesPanel } from '../privacy/CookiePreferences';

export type LegalPageKind =
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'disclaimer'
  | 'acceptable-use'
  | 'security'
  | 'copyright'
  | 'contact';

interface LegalPageViewProps {
  kind: LegalPageKind;
  isAuthenticated: boolean;
  cookieConsent: CookieConsentState;
  onSaveCookieConsent: (selection: CookieConsentSelection | boolean) => void;
  onOpenCookieModal: () => void;
  onNavigate: (to: string) => void;
}

const SecuritySections = [
  {
    id: 'device-protection',
    number: '01',
    title: 'Protected on your device first',
    text: 'Your browser encrypts vault records using a random vault key. Your passphrase protects that key. The server receives encrypted records and sync metadata, not your readable vault contents or passphrase.',
  },
  {
    id: 'recovery-key',
    number: '02',
    title: 'Your passphrase and Personal Recovery Kit',
    text: 'During setup you receive a Personal Recovery Key. Save it outside your vault. If you forget your passphrase, sign in, complete any required two-factor authentication, verify your email code and use a previously enrolled compatible device passkey (requires the original browser data) or enter your offline recovery key to choose a new passphrase without losing saved items. If the passphrase and all recovery methods are lost, LOK cannot decrypt the existing records; an independently encrypted backup and its backup passphrase may let you restore its contents.',
  },
  {
    id: 'account-isolation',
    number: '03',
    title: 'Account separation and extra sign-in protection',
    text: 'Google or GitHub verifies your account identity, not your vault passphrase. After sign-in, your browser still needs your separate passphrase to decrypt the saved items. Optional authenticator-app MFA protects account access, and Settings lets you revoke other sessions.',
  },
  {
    id: 'offline-helpers',
    number: '04',
    title: 'Private imports and exposed password checks',
    text: 'Service icons, search, and password imports from other browsers or managers happen directly inside your browser without uploading readable files. When you run an optional exposed password check, your actual passwords are never shared.',
  },
  {
    id: 'technical-specifications',
    number: '05',
    title: 'Technical security and source review',
    text: 'The browser uses AES-256-GCM for vault encryption, PBKDF2-HMAC-SHA256 (600,000 default iterations) for the passphrase-derived wrapping key, and HKDF-SHA256 for recovery-key wrapping. Source code is publicly reviewable under the repository license; LOK has not undergone an independent security audit.',
  },
  {
    id: 'disclosure',
    number: '06',
    title: 'Report a security concern',
    text: 'If you notice a potential security issue, notify us privately at lokvaultsafe@gmail.com with clear steps to reproduce it. Please do not test against other people’s accounts and never share passwords, verification codes, recovery keys, or passphrases.',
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
        <header className="space-y-4 border-b border-[#090909]/12 dark:border-white/14 pb-8">
          <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
            {doc.kicker}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em]">
            {doc.title}
          </h1>
          <OrangeUnderlineSVG className="grayscale w-36" />
          <p className="text-[15px] leading-relaxed text-[#535353] dark:text-[#BBBBBB]">{doc.subtitle}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#535353] dark:text-[#BBBBBB]">
            <span>
              Effective: <strong className="font-medium text-[#090909] dark:text-[#FFFFFF]">{doc.effectiveDate}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Last updated:{' '}
              <strong className="font-medium text-[#090909] dark:text-[#FFFFFF]">{doc.lastUpdated}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">lok-snowy.vercel.app</span>
          </div>
        </header>

        {/* Mobile inline Table of Contents */}
        <nav
          aria-label="Table of contents"
          className="lg:hidden border-b border-[#090909]/10 dark:border-white/12 pb-6 space-y-2.5"
        >
          <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#535353] dark:text-[#BBBBBB]">
            Contents
          </p>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {doc.sections.map((sec) => (
              <li key={sec.id}>
                <button
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  className="text-left text-[#090909]/80 dark:text-[#D4D4D4] hover:text-[#333333] dark:hover:text-[#DDDDDD] cursor-pointer"
                >
                  <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] mr-1.5">
                    {sec.number}.
                  </span>
                  {sec.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* Numbered sections separated strictly by hairline dividers */}
        <section className="divide-y divide-[#090909]/10 dark:divide-white/12">
          {doc.sections.map((sec) => (
            <div key={sec.id} id={sec.id} className="py-7 first:pt-2 space-y-3 scroll-mt-8">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-[#333333] dark:text-[#DDDDDD] shrink-0">{sec.number}</span>
                <h2 className="font-serif text-2xl sm:text-[1.75rem] leading-snug text-[#090909] dark:text-[#FFFFFF]">
                  {sec.title}
                </h2>
              </div>
              <div className="space-y-3 pl-0 sm:pl-7 text-[15px] leading-[1.72] text-[#090909]/88 dark:text-[#D4D4D4]">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Jurisdiction & legal review note */}
        <div className="border-t border-[#090909]/15 dark:border-white/16 pt-6 space-y-3">
          <p className="text-xs leading-relaxed text-[#535353] dark:text-[#BBBBBB]">{doc.legalReviewNote}</p>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <a
              href="mailto:lokvaultsafe@gmail.com"
              className="font-mono text-[#333333] dark:text-[#DDDDDD] underline decoration-current/40 underline-offset-4 hover:decoration-current"
            >
              lokvaultsafe@gmail.com
            </a>
            <span aria-hidden="true" className="text-[#535353] dark:text-[#BBBBBB]">
              ·
            </span>
            <a
              href="/help"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('/help');
              }}
              className="text-[#333333] dark:text-[#DDDDDD] underline decoration-current/40 underline-offset-4 hover:decoration-current cursor-pointer"
            >
              Help Center
            </a>
            <span aria-hidden="true" className="text-[#535353] dark:text-[#BBBBBB]">
              ·
            </span>
            <a
              href="/contact"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="text-[#333333] dark:text-[#DDDDDD] underline decoration-current/40 underline-offset-4 hover:decoration-current cursor-pointer"
            >
              Support &amp; Contact
            </a>
            <span aria-hidden="true" className="text-[#535353] dark:text-[#BBBBBB]">
              ·
            </span>
            <a
              href="/"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate('/');
              }}
              className="text-[#090909] dark:text-[#FFFFFF] hover:text-[#333333] dark:hover:text-[#DDDDDD] cursor-pointer"
            >
              Back to LOK
            </a>
          </div>
        </div>
      </div>

      {/* Desktop sticky Table of Contents */}
      <aside className="hidden lg:block lg:col-span-4">
        <div className="sticky top-10 border-t border-[#090909]/12 dark:border-white/14 pt-5 space-y-4">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#535353] dark:text-[#BBBBBB]">
            Contents
          </p>
          <nav aria-label="Document sections" className="space-y-1.5">
            {doc.sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollToSection(sec.id)}
                className="flex w-full items-baseline gap-2.5 py-1 text-left text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#333333] dark:hover:text-[#DDDDDD] transition-colors cursor-pointer"
              >
                <span className="font-mono text-[10px] shrink-0">{sec.number}</span>
                <span className="truncate">{sec.title}</span>
              </button>
            ))}
          </nav>

          <div className="border-t border-[#090909]/10 dark:border-white/12 pt-4 space-y-1.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
            <div>Related policies</div>
            <div className="flex flex-col items-start gap-1 text-[#333333] dark:text-[#DDDDDD]">
              {[
                { to: '/terms', label: 'Terms of Use' },
                { to: '/privacy', label: 'Privacy Policy' },
                { to: '/disclaimer', label: 'Disclaimer' },
                { to: '/acceptable-use', label: 'Acceptable Use Policy' },
                { to: '/copyright', label: 'Copyright & IP' },
                { to: '/security', label: 'Security & privacy' },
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

const INFRINGEMENT_CATEGORIES = [
  'Unauthorized website copy',
  'Copied original illustration or artwork',
  'Unauthorized source-code redistribution',
  'Brand impersonation or lookalike site',
  'Unauthorized use of LOK-owned asset',
] as const;

const CopyrightInfringementReporter: React.FC = () => {
  const [category, setCategory] = useState<string>(INFRINGEMENT_CATEGORIES[0]);
  const [infringingUrl, setInfringingUrl] = useState('');
  const [originalReference, setOriginalReference] = useState('');
  const [ownerOrRepName, setOwnerOrRepName] = useState('');
  const [evidenceDetails, setEvidenceDetails] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

  const reportBody = [
    `Copyright / IP Report Category: ${category}`,
    `Reporting Party (Owner or Authorized Representative): ${ownerOrRepName.trim() || '[Your name / authorization]'}`,
    `Supporting / Infringing URL(s): ${infringingUrl.trim() || '[Provide exact URL(s)]'}`,
    `Original LOK Asset or Page: ${originalReference.trim() || '[e.g., https://lok-snowy.vercel.app/ or specific file/illustration]'}`,
    '',
    'Supporting Evidence & Ownership Details:',
    evidenceDetails.trim() || '[Describe observed similarity, dates, screenshots, or ownership records]',
  ].join('\n');

  const mailtoHref = `mailto:lokvaultsafe@gmail.com?subject=${encodeURIComponent(
    `LOK IP Report: ${category}`
  )}&body=${encodeURIComponent(reportBody)}`;

  const underlineField =
    'w-full bg-transparent border-b border-[#090909]/20 dark:border-white/20 pb-2 pt-1 text-sm text-[#090909] dark:text-[#FFFFFF] placeholder:text-[#535353]/60 dark:placeholder:text-[#BBBBBB]/60 focus:border-[#333333] dark:focus:border-[#DDDDDD] focus:outline-none';
  const labelClass = 'block text-[11px] font-medium text-[#535353] dark:text-[#BBBBBB]';

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard?.writeText(reportBody);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section
      id="copyright-report"
      className="border-t border-[#090909]/12 dark:border-white/14 pt-8 space-y-5 scroll-mt-8"
    >
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#333333] dark:text-[#DDDDDD]">
          MANUAL IP &amp; COPYRIGHT REPORT
        </p>
        <h2 className="font-serif text-2xl sm:text-3xl text-[#090909] dark:text-[#FFFFFF]">
          Report unauthorized use or brand impersonation.
        </h2>
        <p className="text-sm leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
          The copyright owner or an authorized representative can prepare a structured report with supporting URLs, ownership details, and factual evidence to send manually to{' '}
          <a
            href="mailto:lokvaultsafe@gmail.com"
            className="font-mono text-xs text-[#333333] dark:text-[#DDDDDD] underline decoration-current/40 underline-offset-4 hover:decoration-current"
          >
            lokvaultsafe@gmail.com
          </a>
          . Reports are reviewed individually—LOK never issues automated accusations or unverified legal notices.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <label htmlFor="ip-report-category" className={labelClass}>
            Report category
          </label>
          <select
            id="ip-report-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={`${underlineField} cursor-pointer`}
          >
            {INFRINGEMENT_CATEGORIES.map((item) => (
              <option
                key={item}
                value={item}
                className="bg-white dark:bg-[#121212] text-[#090909] dark:text-[#FFFFFF]"
              >
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ip-report-owner" className={labelClass}>
            Owner or authorized representative
          </label>
          <input
            id="ip-report-owner"
            type="text"
            value={ownerOrRepName}
            onChange={(e) => setOwnerOrRepName(e.target.value)}
            placeholder="Name and role / authorization"
            className={underlineField}
          />
        </div>

        <div>
          <label htmlFor="ip-report-url" className={labelClass}>
            Supporting URL(s)
          </label>
          <input
            id="ip-report-url"
            type="url"
            value={infringingUrl}
            onChange={(e) => setInfringingUrl(e.target.value)}
            placeholder="https://example.com/..."
            className={`${underlineField} font-mono text-xs`}
          />
        </div>

        <div>
          <label htmlFor="ip-report-original" className={labelClass}>
            Original LOK asset or page
          </label>
          <input
            id="ip-report-original"
            type="text"
            value={originalReference}
            onChange={(e) => setOriginalReference(e.target.value)}
            placeholder="https://lok-snowy.vercel.app/..."
            className={`${underlineField} font-mono text-xs`}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="ip-report-evidence" className={labelClass}>
            Evidence &amp; ownership notes
          </label>
          <textarea
            id="ip-report-evidence"
            rows={3}
            value={evidenceDetails}
            onChange={(e) => setEvidenceDetails(e.target.value)}
            placeholder="Summarize specific assets, timestamps, or supporting details..."
            className={`${underlineField} resize-y`}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <a
          href={mailtoHref}
          className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors"
        >
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open email draft</span>
        </a>

        <button
          type="button"
          onClick={handleCopyReport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#090909]/15 dark:border-white/16 px-4 py-2.5 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-white dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          {copiedReport ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
              <span>Report summary copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy report summary</span>
            </>
          )}
        </button>
      </div>
    </section>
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
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#050505] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      <div className="relative z-20 bg-[#FFFFFF] dark:bg-[#050505] flex-1 flex flex-col">
        {/* Minimal unboxed top bar */}
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-7 pb-4 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-5">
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
              className="inline-flex items-center gap-1.5 text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#090909] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to LOK</span>
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <ThemeToggle monochrome />
            <a
              href={isAuthenticated ? '/vault' : '/auth'}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate(isAuthenticated ? '/vault' : '/auth');
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] px-3 py-2 text-xs font-semibold text-white hover:bg-[#333333] dark:bg-white dark:text-[#090909] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isAuthenticated ? 'Open vault' : 'Sign in'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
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
          {kind === 'copyright' && (
            <div className="space-y-12">
              <LegalArticleLayout doc={COPYRIGHT_DOCUMENT} onNavigate={onNavigate} />
              <div className="max-w-3xl">
                <CopyrightInfringementReporter />
              </div>
            </div>
          )}

          {kind === 'cookies' && (
            <div className="max-w-3xl space-y-12">
              <header className="space-y-4 border-b border-[#090909]/12 dark:border-white/14 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                  COOKIE POLICY & BROWSER STORAGE
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em]">
                  Transparent browser storage.
                </h1>
                <OrangeUnderlineSVG className="grayscale w-36" />
                <p className="text-[15px] leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                  What LOK actually stores inside your browser—and the advertising and tracking
                  cookies it refuses to load.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  <span>
                    Effective: <strong className="font-medium text-[#090909] dark:text-[#FFFFFF]">{LEGAL_EFFECTIVE_DATE}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Last updated: <strong className="font-medium text-[#090909] dark:text-[#FFFFFF]">{LEGAL_UPDATED_DATE}</strong>
                  </span>
                </div>
              </header>

              <section className="space-y-8 text-[15px] leading-relaxed text-[#090909]/88 dark:text-[#D4D4D4]">
                <div className="space-y-2 border-b border-[#090909]/10 dark:border-white/12 pb-6">
                  <h2 className="font-serif text-2xl text-[#090909] dark:text-[#FFFFFF]">
                    01. Essential sign-in, preferences &amp; opt-in public analytics
                  </h2>
                  <p className="text-sm text-[#535353] dark:text-[#BBBBBB]">
                    LOK runs zero advertising pixels or marketing trackers. Essential browser storage
                    keeps you signed in, remembers your appearance theme, and saves your consent
                    choice. Optional Google Analytics (Measurement ID G-R8QMKMTLV4) loads only after
                    you explicitly opt in, only on public informational pages, and never on sign-in,
                    onboarding, recovery, vault workspace, or settings routes.
                  </p>
                </div>

                <div className="divide-y divide-[#090909]/10 dark:divide-white/12 border-t border-b border-[#090909]/10 dark:border-white/12 text-xs">
                  <div className="grid grid-cols-12 gap-3 py-3.5 font-medium text-[#535353] dark:text-[#BBBBBB]">
                    <div className="col-span-4">Item</div>
                    <div className="col-span-3">Category</div>
                    <div className="col-span-5">Purpose</div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-medium text-[#090909] dark:text-[#FFFFFF]">Sign-in session</div>
                    <div className="col-span-3 text-[#333333] dark:text-[#DDDDDD]">Strictly necessary</div>
                    <div className="col-span-5 text-[#535353] dark:text-[#BBBBBB]">
                      Keeps you safely signed in across visits and protects sign-in verification.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-medium text-[#090909] dark:text-[#FFFFFF]">Appearance theme</div>
                    <div className="col-span-3 text-[#333333] dark:text-[#DDDDDD]">Strictly necessary</div>
                    <div className="col-span-5 text-[#535353] dark:text-[#BBBBBB]">
                      Remembers your light or dark mode choice so pages load without flickering.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-medium text-[#090909] dark:text-[#FFFFFF]">Privacy preferences</div>
                    <div className="col-span-3 text-[#333333] dark:text-[#DDDDDD]">Strictly necessary</div>
                    <div className="col-span-5 text-[#535353] dark:text-[#BBBBBB]">
                      Saves the choices you select below.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-medium text-[#090909] dark:text-[#FFFFFF]">Optional display settings</div>
                    <div className="col-span-3 text-[#090909] dark:text-[#FFFFFF]">Functional</div>
                    <div className="col-span-5 text-[#535353] dark:text-[#BBBBBB]">
                      Optional interface convenience setting (only saved if you opt in).
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-medium text-[#090909] dark:text-[#FFFFFF]">
                      Google Analytics (_ga, _ga_*)
                    </div>
                    <div className="col-span-3 text-[#090909] dark:text-[#FFFFFF]">Analytics (opt-in)</div>
                    <div className="col-span-5 text-[#535353] dark:text-[#BBBBBB]">
                      Measures public informational page views (G-R8QMKMTLV4) only after consent, with
                      ad personalization disabled, URL parameters stripped, and cookies removed on
                      withdrawal.
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <h2 className="font-serif text-3xl text-[#090909] dark:text-[#FFFFFF]">
                    02. Manage your preferences
                  </h2>
                  <p className="text-sm text-[#535353] dark:text-[#BBBBBB]">
                    Marketing cookies are never used on LOK. Analytics remains off unless you opt in
                    below, and withdrawing consent disables tracking immediately without signing you out.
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
                <header className="space-y-4 border-b border-[#090909]/12 dark:border-white/14 pb-8">
                  <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                    SECURITY &amp; PRIVACY
                  </p>
                  <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em] text-[#090909] dark:text-[#FFFFFF]">
                    Your privacy comes first.
                  </h1>
                  <OrangeUnderlineSVG className="grayscale w-36" />
                  <p className="text-[15px] leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    Your passwords and private information are protected on your device before they
                    are synchronized. Your vault stays under your control.
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#535353] dark:text-[#BBBBBB]">
                    <span>
                      Effective: <strong className="font-medium text-[#090909] dark:text-[#FFFFFF]">{LEGAL_EFFECTIVE_DATE}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Last updated: <strong className="font-medium text-[#090909] dark:text-[#FFFFFF]">{LEGAL_UPDATED_DATE}</strong>
                    </span>
                  </div>
                </header>

                <section className="divide-y divide-[#090909]/10 dark:divide-white/12">
                  {SecuritySections.map((sec) => (
                    <div key={sec.id} id={sec.id} className="py-7 first:pt-2 space-y-3 scroll-mt-8">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs text-[#333333] dark:text-[#DDDDDD]">{sec.number}</span>
                        <h2 className="font-serif text-2xl sm:text-[1.75rem] text-[#090909] dark:text-[#FFFFFF]">
                          {sec.title}
                        </h2>
                      </div>
                      <p className="sm:pl-7 text-[15px] leading-[1.72] text-[#090909]/88 dark:text-[#D4D4D4]">
                        {sec.text}
                      </p>
                      {sec.id === 'technical-specifications' && (
                        <div className="sm:pl-7 flex flex-wrap gap-4 text-xs text-[#333333] dark:text-[#DDDDDD]">
                          <a className="hover:underline" href={SECURITY_WHITEPAPER_URL}>Read the security whitepaper ↗</a>
                          <a className="hover:underline" href={PUBLIC_SOURCE_URL}>Review the source code ↗</a>
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              </div>

              <aside className="hidden lg:block lg:col-span-4">
                <div className="sticky top-10 border-t border-[#090909]/12 dark:border-white/14 pt-5 space-y-4">
                  <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#535353] dark:text-[#BBBBBB]">
                    Contents
                  </p>
                  <nav aria-label="Security sections" className="space-y-1.5">
                    {SecuritySections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() =>
                          document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className="flex w-full items-baseline gap-2.5 py-1 text-left text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#333333] dark:hover:text-[#DDDDDD] cursor-pointer"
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
              <header className="space-y-4 border-b border-[#090909]/12 dark:border-white/14 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                  SUPPORT & CONTACT
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Reach the LOK team directly.
                </h1>
                <OrangeUnderlineSVG className="grayscale w-36" />
              </header>

              <section id="help" className="space-y-8 scroll-mt-8">
                <div className="border-b border-[#090909]/12 dark:border-white/14 pb-8 space-y-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#535353] dark:text-[#BBBBBB]">
                    Official Support & Transactional Address
                  </p>
                  <div className="font-mono text-xl sm:text-2xl text-[#090909] dark:text-[#FFFFFF] break-all">
                    lokvaultsafe@gmail.com
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <a
                      href="mailto:lokvaultsafe@gmail.com?subject=LOK%20Support%20Inquiry"
                      className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Email support</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopySupport}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#090909]/15 dark:border-white/16 px-4 py-2.5 text-xs font-medium text-[#090909] dark:text-[#FFFFFF] hover:bg-white dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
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
                  className="border-b border-[#090909]/12 dark:border-white/14 pb-8 space-y-2 scroll-mt-8"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                    <ShieldAlert className="h-4 w-4 text-[#333333] dark:text-[#DDDDDD]" aria-hidden="true" />
                    <h2>Report a security vulnerability</h2>
                  </div>
                  <p className="text-sm leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                    Found a potential security weakness? Send clear reproduction details privately to{' '}
                    <a
                      href="mailto:lokvaultsafe@gmail.com?subject=LOK%20Security%20Vulnerability%20Report"
                      className="font-mono text-xs text-[#333333] dark:text-[#DDDDDD] underline decoration-current/40 underline-offset-4 hover:decoration-current"
                    >
                      lokvaultsafe@gmail.com
                    </a>
                    . Do not run automated scanners or access other users’ data.
                  </p>
                </div>

                {/* Critical security warning */}
                <div className="bg-[#EAEAEA]/55 dark:bg-[#202020] rounded-xl px-6 py-5 space-y-2 border border-[#909090]/25 dark:border-[#909090]/35">
                  <h2 className="text-sm font-medium text-[#090909] dark:text-[#FFFFFF]">
                    Never share secrets in support emails
                  </h2>
                  <p className="text-xs leading-relaxed text-[#090909]/80 dark:text-[#D4D4D4]">
                    For your protection, <strong>never include passwords, API keys, one-time codes (OTPs),
                    your vault passphrase, or recovery codes</strong> when emailing{' '}
                    <span className="font-mono">lokvaultsafe@gmail.com</span>. LOK support cannot
                    recover a forgotten vault passphrase or inspect encrypted records.
                  </p>
                </div>

                <CopyrightInfringementReporter />

                <div className="flex flex-wrap items-center gap-6 text-xs text-[#333333] dark:text-[#DDDDDD] pt-2">
                  {[
                    { to: '/help', label: 'Help Center' },
                    { to: '/security', label: 'Security & privacy' },
                    { to: '/privacy', label: 'Privacy Policy' },
                    { to: '/disclaimer', label: 'Disclaimer' },
                    { to: '/acceptable-use', label: 'Acceptable Use Policy' },
                    { to: '/copyright', label: 'Copyright & IP' },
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
      </div>

      <EditorialFooter
        onNavigate={onNavigate}
        onOpenCookiePreferences={onOpenCookieModal}
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
};
