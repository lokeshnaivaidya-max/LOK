import React, { useEffect } from 'react';
import { VaultPreview } from './VaultPreview';
import { SECURITY_WHITEPAPER_URL, PUBLIC_SOURCE_URL } from '../../lib/seo/home';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Mail } from 'lucide-react';
import { HELP_QA_ITEMS, OFFICIAL_EMAIL } from '../../lib/seo/seoMetadata';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { EditorialFooter } from '../landing/EditorialFooter';
import { OrangeUnderlineSVG } from '../landing/SketchIllustrations';

interface HelpPageProps {
  isAuthenticated: boolean;
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({
  isAuthenticated,
  onNavigate,
  onOpenCookiePreferences,
}) => {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (window.location.hash === '#vault-preview') {
      document.getElementById('vault-preview')?.scrollIntoView();
    }
  }, []);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(to);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#050505] text-[#090909] dark:text-[#FFFFFF] flex flex-col">
      <div className="relative z-20 bg-[#FFFFFF] dark:bg-[#050505] flex-1 flex flex-col">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-7 pb-4 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-5">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              aria-label="LOK home"
              className="cursor-pointer"
            >
              <LokBrandLogo size="sm" surface="light" />
            </a>
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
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
              onClick={(e) => handleLink(e, isAuthenticated ? '/vault' : '/auth')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#090909] px-3 py-2 text-xs font-semibold text-white hover:bg-[#333333] dark:bg-white dark:text-[#090909] dark:hover:bg-[#EAEAEA] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isAuthenticated ? 'Open vault' : 'Sign in'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-6 pt-10 pb-20 lg:px-8">
        <motion.article
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-10">
              <header className="space-y-4 border-b border-[#090909]/12 dark:border-white/14 pb-8">
                <p className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#333333] dark:text-[#DDDDDD]">
                  HELP CENTER &amp; ANSWERS
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl leading-[0.98] tracking-[-0.02em]">
                  Clear answers on how LOK works.
                </h1>
                <OrangeUnderlineSVG className="grayscale w-36" />
                <p className="text-[15px] leading-relaxed text-[#535353] dark:text-[#BBBBBB]">
                  Clear answers covering how LOK protects your data on your device, Google and
                  GitHub sign-in, syncing across devices, encrypted backups, and passphrase recovery
                  limits for LOK — Lock. Organize. Keep.
                </p>
              </header>

              {/* Mobile Contents */}
              <nav
                aria-label="Help topics"
                className="lg:hidden border-b border-[#090909]/10 dark:border-white/12 pb-6 space-y-2.5"
              >
                <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#535353] dark:text-[#BBBBBB]">
                  Questions
                </p>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {HELP_QA_ITEMS.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="text-left text-[#090909]/80 dark:text-[#D4D4D4] hover:text-[#333333] dark:hover:text-[#DDDDDD]"
                      >
                        <span className="font-mono text-[11px] text-[#535353] dark:text-[#BBBBBB] mr-1.5">
                          {item.number}.
                        </span>
                        {item.question}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>

              {/* Concise Direct Answers */}
              <section aria-label="Frequently asked questions" className="divide-y divide-[#090909]/10 dark:divide-white/12">
                {HELP_QA_ITEMS.map((item) => (
                  <div key={item.id} id={item.id} className="py-7 first:pt-2 space-y-3 scroll-mt-8">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-xs text-[#333333] dark:text-[#DDDDDD] shrink-0">
                        {item.number}
                      </span>
                      <h2 className="font-serif text-2xl sm:text-[1.75rem] leading-snug text-[#090909] dark:text-[#FFFFFF]">
                        {item.question}
                      </h2>
                    </div>
                    <p className="sm:pl-7 text-[15px] leading-[1.72] text-[#090909]/88 dark:text-[#D4D4D4]">
                      {item.answer}
                    </p>
                    {item.relatedLinks.length > 0 && (
                      <div className="sm:pl-7 flex flex-wrap items-center gap-4 pt-1 text-xs">
                        {item.relatedLinks.map((link) => (
                          <a
                            key={link.to}
                            href={link.to}
                            onClick={(e) => handleLink(e, link.to)}
                            className="text-[#333333] dark:text-[#DDDDDD] underline decoration-current/40 underline-offset-4 hover:decoration-current"
                          >
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </section>

              <div className="border-t border-[#090909]/15 dark:border-white/16 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="text-[#535353] dark:text-[#BBBBBB]">
                  Still need help? Reach out directly without sending passwords or passphrases.
                </div>
                <a
                  href={`mailto:${OFFICIAL_EMAIL}?subject=LOK%20Help%20Inquiry`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#090909] dark:bg-[#FFFFFF] px-4 py-2 font-medium text-[#FFFFFF] dark:text-[#050505] hover:bg-[#333333] dark:hover:bg-[#EAEAEA] transition-colors"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{OFFICIAL_EMAIL}</span>
                </a>
              </div>
            </div>

            <aside className="hidden lg:block lg:col-span-4">
              <div className="sticky top-10 border-t border-[#090909]/12 dark:border-white/14 pt-5 space-y-5">
                <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#535353] dark:text-[#BBBBBB]">
                  Questions
                </p>
                <nav aria-label="Help sections" className="space-y-1.5">
                  {HELP_QA_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="flex w-full items-baseline gap-2.5 py-1 text-left text-xs text-[#535353] dark:text-[#BBBBBB] hover:text-[#333333] dark:hover:text-[#DDDDDD] transition-colors"
                    >
                      <span className="font-mono text-[10px] shrink-0">{item.number}</span>
                      <span className="truncate">{item.question}</span>
                    </a>
                  ))}
                </nav>

                <div className="border-t border-[#090909]/10 dark:border-white/12 pt-4 space-y-1.5 text-xs text-[#535353] dark:text-[#BBBBBB]">
                  <div>Documentation &amp; policies</div>
                  <a href={SECURITY_WHITEPAPER_URL} className="hover:underline">Technical security whitepaper ↗</a>
                  <a href={PUBLIC_SOURCE_URL} className="hover:underline">Public source code ↗</a>
                  <div className="flex flex-col items-start gap-1 text-[#333333] dark:text-[#DDDDDD]">
                    <a
                      href="/security"
                      onClick={(e) => handleLink(e, '/security')}
                      className="hover:underline"
                    >
                      Security &amp; privacy
                    </a>
                    <a
                      href="/privacy"
                      onClick={(e) => handleLink(e, '/privacy')}
                      className="hover:underline"
                    >
                      Privacy Policy
                    </a>
                    <a
                      href="/terms"
                      onClick={(e) => handleLink(e, '/terms')}
                      className="hover:underline"
                    >
                      Terms of Use
                    </a>
                    <a
                      href="/disclaimer"
                      onClick={(e) => handleLink(e, '/disclaimer')}
                      className="hover:underline"
                    >
                      Disclaimer
                    </a>
                    <a
                      href="/contact"
                      onClick={(e) => handleLink(e, '/contact')}
                      className="hover:underline"
                    >
                      Contact &amp; Support
                    </a>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </motion.article>
        <VaultPreview />
        </main>
      </div>

      <EditorialFooter
        onNavigate={onNavigate}
        onOpenCookiePreferences={onOpenCookiePreferences}
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
};
