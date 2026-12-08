import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import type { CookieConsentState } from '../../lib/privacy/cookieConsent';
import { LokBrandLogo } from '../branding/LokLogo';
import { EditorialFooter } from '../landing/EditorialFooter';
import { OrangeUnderlineSVG } from '../landing/SketchIllustrations';
import { CookiePreferencesPanel } from '../privacy/CookiePreferences';

export type LegalPageKind = 'privacy' | 'terms' | 'cookies' | 'security' | 'contact';

interface LegalPageViewProps {
  kind: LegalPageKind;
  isAuthenticated: boolean;
  cookieConsent: CookieConsentState;
  onSaveCookieConsent: (functional: boolean) => void;
  onOpenCookieModal: () => void;
  onNavigate: (to: string) => void;
}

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
    <div className="min-h-screen bg-[#F6F7FA] text-[#171D30] flex flex-col">
      {/* Unboxed minimal editorial top bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 pt-7 pb-4 lg:px-8">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            aria-label="LOK home"
            className="cursor-pointer"
          >
            <LokBrandLogo size="sm" surface="light" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-[#5E657A] hover:text-[#171D30] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to LOK</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#304DA8] hover:text-[#18213B] transition-colors cursor-pointer"
        >
          <span>{isAuthenticated ? 'Open vault' : 'Sign in'}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Editorial Prose */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pt-10 pb-20 lg:px-8">
        <motion.article
          key={kind}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-12"
        >
          {kind === 'privacy' && (
            <>
              <header className="space-y-4 border-b border-[#171D30]/12 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                  PRIVACY POLICY
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Only your device holds the key.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
                <p className="pt-2 text-sm leading-relaxed text-[#5E657A]">
                  Effective 2026 · Applies to LOK at{' '}
                  <span className="font-mono text-[#171D30]">lok-snowy.vercel.app</span>
                </p>
              </header>

              <section className="space-y-8 text-[15px] leading-relaxed text-[#171D30]/88">
                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    1. Authentication & Account Metadata
                  </h2>
                  <p>
                    LOK signs users in exclusively through Google and GitHub OAuth via Supabase Auth
                    using PKCE verification. When you authenticate, LOK receives your OAuth user ID,
                    display name, email address, and provider identifier so encrypted records can be
                    scoped to your account.
                  </p>
                </div>

                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    2. Zero-Knowledge Vault Ciphertext
                  </h2>
                  <p>
                    Before any credential, secure note, or custom collection leaves your browser, it
                    is serialized and sealed locally with <span className="font-mono text-xs">AES-256-GCM</span>{' '}
                    using a 256-bit Vault Encryption Key wrapped by your separate vault passphrase (
                    <span className="font-mono text-xs">PBKDF2-SHA256</span>, 600,000 iterations).
                    Neither Supabase nor LOK receives your vault passphrase, unwrapped key, or
                    plaintext vault items.
                  </p>
                </div>

                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    3. Infrastructure & Subprocessors
                  </h2>
                  <p>
                    Encrypted vault rows, wrapped key metadata, and database row-level security
                    policies are hosted on <strong>Supabase</strong> (PostgreSQL + Auth). The web
                    application bundle and HTTP security headers are served by <strong>Vercel</strong>.
                    Optional transactional emails configured by the operator originate from{' '}
                    <span className="font-mono text-xs text-[#304DA8]">lokvaultsafe@gmail.com</span>.
                  </p>
                </div>

                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    4. Browser Storage & Zero Trackers
                  </h2>
                  <p>
                    LOK does not load third-party analytics SDKs, advertising pixels, or marketing
                    cookies. Essential browser storage is limited to Supabase OAuth session/PKCE
                    tokens, appearance preferences, and your cookie choice. Your unwrapped vault key
                    lives strictly in volatile browser memory until you lock or leave inactive.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    5. Honest Audit Disclosure & Questions
                  </h2>
                  <p>
                    This application has not undergone an independent third-party compliance
                    certification or formal cryptographic audit. You can delete your encrypted vault
                    inside Settings at any time or contact{' '}
                    <a
                      href="mailto:lokvaultsafe@gmail.com"
                      className="font-mono text-xs text-[#304DA8] hover:underline"
                    >
                      lokvaultsafe@gmail.com
                    </a>
                    .
                  </p>
                </div>
              </section>
            </>
          )}

          {kind === 'terms' && (
            <>
              <header className="space-y-4 border-b border-[#171D30]/12 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                  TERMS OF USE
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Simple rules for a private vault.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
              </header>

              <section className="space-y-8 text-[15px] leading-relaxed text-[#171D30]/88">
                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    1. Personal Credential Workspace
                  </h2>
                  <p>
                    LOK is provided as a personal zero-knowledge password and secret manager. You
                    retain full ownership of every record encrypted under your account.
                  </p>
                </div>

                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    2. Passphrase & Backup Responsibility
                  </h2>
                  <p>
                    Because your vault passphrase never leaves your browser and LOK holds no escrowed
                    recovery keys, a forgotten vault passphrase cannot be reset by email or support.
                    You are solely responsible for memorizing your passphrase and retaining offline{' '}
                    <span className="font-mono text-xs">.lok-backup.json</span> exports.
                  </p>
                </div>

                <div className="space-y-2.5 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">3. Acceptable Use</h2>
                  <p>
                    Do not attempt to probe, bypass Row Level Security policies, abuse OAuth flows,
                    or disrupt service availability for other users.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h2 className="font-serif text-2xl text-[#171D30]">4. Warranty Disclaimer</h2>
                  <p>
                    LOK is supplied on an “as is” basis without implied warranties of uninterrupted
                    availability. Maintain encrypted exports of critical credentials and contact{' '}
                    <a
                      href="mailto:lokvaultsafe@gmail.com"
                      className="font-mono text-xs text-[#304DA8] hover:underline"
                    >
                      lokvaultsafe@gmail.com
                    </a>{' '}
                    with questions.
                  </p>
                </div>
              </section>
            </>
          )}

          {kind === 'cookies' && (
            <>
              <header className="space-y-4 border-b border-[#171D30]/12 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                  COOKIE POLICY & STORAGE
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Transparent browser storage.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
                <p className="text-sm leading-relaxed text-[#5E657A]">
                  What LOK actually stores in your browser—and what it refuses to track.
                </p>
              </header>

              <section className="space-y-8 text-[15px] leading-relaxed text-[#171D30]/88">
                <div className="divide-y divide-[#171D30]/10 border-t border-b border-[#171D30]/10 text-xs">
                  <div className="grid grid-cols-12 gap-3 py-3.5 font-medium text-[#5E657A]">
                    <div className="col-span-4">Storage key</div>
                    <div className="col-span-3">Category</div>
                    <div className="col-span-5">Purpose</div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30]">sb-*-auth-token</div>
                    <div className="col-span-3 text-[#304DA8]">Strictly necessary</div>
                    <div className="col-span-5 text-[#5E657A]">
                      Supabase PKCE OAuth verifier and active user authentication session.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30]">lok-theme-preference</div>
                    <div className="col-span-3 text-[#304DA8]">Strictly necessary</div>
                    <div className="col-span-5 text-[#5E657A]">
                      Prevents flash of unstyled theme on page reload.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30]">lok-cookie-consent-v1</div>
                    <div className="col-span-3 text-[#304DA8]">Strictly necessary</div>
                    <div className="col-span-5 text-[#5E657A]">
                      Stores your consent choices below.
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-3 py-3.5">
                    <div className="col-span-4 font-mono text-[#171D30]">lok-optional-ui-pref</div>
                    <div className="col-span-3 text-[#171D30]">Functional</div>
                    <div className="col-span-5 text-[#5E657A]">
                      Optional local UI convenience preference (only saved if opted in).
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <h2 className="font-serif text-3xl text-[#171D30]">
                    Manage your preferences
                  </h2>
                  <p className="text-sm text-[#5E657A]">
                    Changing optional storage preferences never signs you out or touches PKCE OAuth
                    verification keys.
                  </p>
                  <CookiePreferencesPanel
                    consent={cookieConsent}
                    onSave={onSaveCookieConsent}
                  />
                </div>
              </section>
            </>
          )}

          {kind === 'security' && (
            <>
              <header className="space-y-4 border-b border-[#171D30]/12 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                  SECURITY ARCHITECTURE
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Designed around browser-side trust boundaries.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
              </header>

              <section className="space-y-8 text-[15px] leading-relaxed text-[#171D30]/88">
                <div className="space-y-2 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    PBKDF2-SHA256 & Key Wrapping
                  </h2>
                  <p>
                    During first-time setup, your browser generates a non-extractable random 256-bit
                    Vault Encryption Key alongside a 128-bit salt. Your vault passphrase derives a
                    wrapping key at <span className="font-mono text-xs">600,000</span> PBKDF2-HMAC-SHA256
                    iterations to wrap that key strictly in memory before cloud sync.
                  </p>
                </div>

                <div className="space-y-2 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    AES-256-GCM with Record AAD Binding
                  </h2>
                  <p>
                    Each credential entry and custom collection uses a fresh 96-bit random IV and
                    Authenticated Additional Data binding ciphertext strictly to its owning{' '}
                    <span className="font-mono text-xs">userId</span>,{' '}
                    <span className="font-mono text-xs">recordType</span>, and{' '}
                    <span className="font-mono text-xs">recordId</span>.
                  </p>
                </div>

                <div className="space-y-2 border-b border-[#171D30]/10 pb-7">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    Row Level Security & CSP Hardening
                  </h2>
                  <p>
                    Supabase PostgreSQL enforces Row Level Security requiring{' '}
                    <span className="font-mono text-xs">auth.uid() = user_id</span> on every table,
                    accompanied by optimistic revision checks and strict Vercel HTTP security
                    headers. Payment card CVV security codes are never stored.
                  </p>
                </div>

                <div className="space-y-2">
                  <h2 className="font-serif text-2xl text-[#171D30]">
                    Responsible Vulnerability Disclosure
                  </h2>
                  <p>
                    If you discover a potential security issue, report it privately to{' '}
                    <a
                      href="mailto:lokvaultsafe@gmail.com"
                      className="font-mono text-xs text-[#304DA8] hover:underline"
                    >
                      lokvaultsafe@gmail.com
                    </a>
                    . Do not include live credentials or passphrases in reports.
                  </p>
                </div>
              </section>
            </>
          )}

          {kind === 'contact' && (
            <>
              <header className="space-y-4 border-b border-[#171D30]/12 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#304DA8]">
                  SUPPORT & CONTACT
                </p>
                <h1 className="font-serif text-5xl sm:text-6xl leading-[0.96] tracking-[-0.02em]">
                  Reach the LOK team directly.
                </h1>
                <OrangeUnderlineSVG className="w-36" />
              </header>

              <section className="space-y-8">
                <div className="border-b border-[#171D30]/12 pb-8 space-y-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-[#5E657A]">
                    Official Support & Transactional Address
                  </p>
                  <div className="font-mono text-xl sm:text-2xl text-[#171D30] break-all">
                    lokvaultsafe@gmail.com
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <a
                      href="mailto:lokvaultsafe@gmail.com?subject=LOK%20Support%20Inquiry"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#18213B] px-5 py-2.5 text-xs font-medium text-[#F6F7FA] hover:bg-[#304DA8] transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Email support</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopySupport}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#171D30]/15 px-4 py-2.5 text-xs font-medium text-[#171D30] hover:bg-white transition-colors cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#304DA8]" aria-hidden="true" />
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

                {/* Critical security warning (open editorial block, no heavy card wall) */}
                <div className="bg-[#FCE0CC]/55 rounded-xl px-6 py-5 space-y-2 border border-[#E77A48]/25">
                  <h2 className="text-sm font-medium text-[#171D30]">
                    Never share secrets in support emails
                  </h2>
                  <p className="text-xs leading-relaxed text-[#171D30]/80">
                    For your protection, <strong>never include passwords, API keys, one-time codes (OTPs),
                    your vault passphrase, or recovery codes</strong> when emailing{' '}
                    <span className="font-mono">lokvaultsafe@gmail.com</span>. LOK support cannot
                    recover a forgotten vault passphrase or inspect encrypted records.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-xs text-[#304DA8] pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('/security')}
                    className="hover:underline cursor-pointer"
                  >
                    Read security architecture
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/privacy')}
                    className="hover:underline cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(isAuthenticated ? '/vault' : '/auth')}
                    className="hover:underline cursor-pointer"
                  >
                    {isAuthenticated ? 'Open vault' : 'Sign in'}
                  </button>
                </div>
              </section>
            </>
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
