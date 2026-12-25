import { KeyRound, Search, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { HEADLINE, INTRO, STEPS, ANSWERS, SECURITY_WHITEPAPER_URL, PUBLIC_SOURCE_URL } from '../../lib/seo/home';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LokBrandLogo, PUBLIC_SHOWCASE_BRANDS, PublicBrandMark } from '../branding/LokBrandMark';
import { InstallAppButton } from '../install/InstallAppButton';
import { ThemeToggle } from '../ThemeToggle';
import './story.css';

const HomeVaultPreview = lazy(() => import('../help/VaultPreview').then(m => ({ default: m.VaultPreview })));

interface LandingPageProps {
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated: boolean;
}

const footerLinks = [
  ['Security', '/security'],
  ['Privacy', '/privacy'],
  ['Terms', '/terms'],
  ['Help', '/help'],
  ['Contact', '/contact'],
  ['Cookies', '/cookies'],
  ['Acceptable use', '/acceptable-use'],
  ['Disclaimer', '/disclaimer'],
  ['Copyright', '/copyright'],
  ['Report a security issue', '/contact#security-report'],
] as const;
const logos = Object.values(PUBLIC_SHOWCASE_BRANDS).map((brand) => brand.assetPath);

export function LandingPage({
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated,
}: LandingPageProps) {
  const film = useRef<HTMLDivElement>(null);
  const [sample, setSample] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!previewRef.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setPreviewReady(true); observer.disconnect(); }
    }, { rootMargin: '200px' });
    observer.observe(previewRef.current);
    return () => observer.disconnect();
  }, []);
  const target = isAuthenticated ? '/vault' : '/auth';
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    // The home animation is unchanged, but its Three.js code should never load on private routes.
    void import('./story.js').then(({ mountStory }) => {
      if (!disposed && film.current) cleanup = mountStory(film.current, logos);
    }).catch(() => {});
    return () => { disposed = true; cleanup?.(); };
  }, []);
  function link(to: string, label: string, className = '') {
    return (
      <a
        key={to}
        className={className}
        href={to}
        onClick={(event) => {
          if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          onNavigate(to);
        }}
      >
        {label}
      </a>
    );
  }
  return (
    <div className="lok-story">
      <div className="landing-nav">
        <header>
          <a
            className="story-brand"
            href="/"
            aria-label="L.O.K home"
            onClick={(event) => {
              event.preventDefault();
              window.scrollTo(0, 0);
            }}
          >
            <LokBrandLogo size="lg" />
          </a>
          <nav className="story-actions" aria-label="Main navigation">
            <a href="#guide">Features</a>
            <a href="#live-demo">Live demo</a>
            {link('/security', 'Security', 'direct')}
            {link('/help', 'Help', 'direct')}
            <details className="lok-mobile-menu"><summary>Menu</summary><div>{link('/security', 'Security')}{link('/help', 'Help')}<a href="#guide">Features</a><a href="#live-demo">Live demo</a>{link('/generator', 'Password generator')}<InstallAppButton className="text-left px-2.5 py-2.5" /></div></details>
            <ThemeToggle />
            {link(target, isAuthenticated ? 'Open vault ↗' : 'Sign in ↗', 'screenplay')}
          </nav>
        </header>
      </div>
      <a className="lok-skip-link" href="#guide">Skip animation to features</a>
      <div ref={film} className="journey">
        <div id="pin">
          <canvas id="world" aria-hidden="true" />
          <main id="frames">
            <div className="shot">
              <div className="over">L.O.K　 /　 Password manager</div>
              <h1>
                {HEADLINE[0]}
                <br />
                <i>{HEADLINE[1]}</i>
              </h1>
              <p className="intro">{INTRO}</p>
              <div className="intro-actions">
                {link(
                  target,
                  isAuthenticated ? 'Open my vault ↗' : 'Get started ↗',
                  'screenplay',
                )}
                <a href="#guide">Explore features ↓</a>
              </div>
            </div>
            <div className="shot">
              <div className="over">Different accounts. Different passwords.</div>
              <h2>
                Too much
                <br />
                <i>to remember.</i>
              </h2>
              <p className="intro">
                Create a different password for every account with the built-in generator. Save each
                one alongside its username.
              </p>
            </div>
            <div className="shot seal">
              <h2>
                One place. <i>Only yours.</i>
              </h2>
            </div>
            <div className="shot collection">
              <div className="over">Sample vault · Select a login to reveal its email</div>
              <h2>
                Find it <i>in seconds.</i>
              </h2>
              <div id="logins">
                {(['github', 'google', 'instagram'] as const).map((id) => (
                  <button
                    key={id}
                    aria-pressed={sample === id}
                    onClick={() => setSample(sample === id ? '' : id)}
                  >
                    <PublicBrandMark brandId={id} />
                    <b>{PUBLIC_SHOWCASE_BRANDS[id].displayName}</b>
                    <span>{sample === id ? 'demo@example.com' : '••••••••'}</span>
                  </button>
                ))}
              </div>
              {link(
                target,
                isAuthenticated ? 'Open my vault ↗' : 'Sign in to L.O.K ↗',
                'textlink',
              )}
            </div>
            <div className="shot closeup">
              <h2 className="sr-only">L.O.K</h2>
              <div className="over">Lock.　Organize.　Keep.</div>
              <a className="guide-link" href="#guide">
                Explore features ↓
              </a>
            </div>
          </main>
        </div>
      </div>
      <section className="guide" id="guide" tabIndex={-1}>
        <h2>
          Inside your <i>vault.</i>
        </h2>
        <div className="steps">
          {STEPS.map(([title, body], i) => {
            const Icon = [ShieldCheck, KeyRound, Search][i];
            return <article key={title}>
              <div className="step-symbol"><Icon size={40} strokeWidth={1.2} aria-hidden="true" /></div>
              <div className="step-content"><h3>{title}</h3><p>{body}</p></div>
              {i === 0 && <a href="#live-demo" className="step-action" aria-label="Try the vault preview"><ArrowUpRight size={25} /><span>Try the preview</span></a>}
            </article>;
          })}
        </div>
        <div className="lok-home-features">
          <h2>Everything in its place.</h2>
          <div className="lok-feature-grid">
            <article><KeyRound aria-hidden="true"/><h3>Create strong passwords</h3><p>Generate a unique password without signing in.</p><a href="/generator">Open password generator ↗</a></article>
            <article><Search aria-hidden="true"/><h3>Find any saved login</h3><p>Search, organize and favorite your entries locally in the vault.</p><a href="#live-demo">Try the live demo ↗</a></article>
            <article><ShieldCheck aria-hidden="true"/><h3>Stay in control</h3><p>Review password health, manage sessions and export encrypted backups.</p>{link('/security', 'Security details ↗')}</article>
          </div>
        </div>
        <div id="live-demo" ref={previewRef} className="lok-home-preview" tabIndex={-1}>
          {previewReady ? <Suspense fallback={<p role="status">Loading sample vault…</p>}><HomeVaultPreview /></Suspense> :
            <button className="screenplay" onClick={() => setPreviewReady(true)}>Load interactive vault preview ↗</button>}
        </div>
        <section className="answers" id="security-summary" aria-labelledby="security-summary-heading">
          <div>
            <div className="over">Security & recovery</div>
            <h2 id="security-summary-heading">
              What stays <i>private?</i>
            </h2>
            {link('/security', 'Explore security ↗', 'textlink')}
            <p><a className="textlink" href={SECURITY_WHITEPAPER_URL}>Read the security whitepaper ↗</a></p>
            <p><a className="textlink" href={PUBLIC_SOURCE_URL}>Review the source code ↗</a></p>
          </div>
          <div>
            {ANSWERS.map(([q, a]) => (
              <details key={q} open>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </section>
      <footer className="endpage">
        <div className="footer-top">
          <p className="footer-tagline">Lock.<br />Organize.<br />Keep.</p>
          {link(target, isAuthenticated ? 'Open vault ↗' : 'Get started ↗', 'screenplay')}
        </div>
        <nav aria-label="Footer">
          {[
            ['Product', 0, 3, 4],
            ['Policies', 1, 2, 5, 6],
            ['Legal & support', 7, 8, 9],
          ].map(([name, ...indices], i) => (
            <div key={name}>
              <h3>{name}</h3>
              {indices.map((index) =>
                link(footerLinks[Number(index)][1], footerLinks[Number(index)][0]),
              )}
              {i === 0 &&
                <a href="/generator">Password generator</a>}
              {i === 0 && <InstallAppButton />}
              {i === 1 && <button onClick={onOpenCookiePreferences}>Cookie preferences</button>}
            </div>
          ))}
        </nav>
        <div className="footer-wordmark" aria-hidden="true">L.O.K</div>
        <div className="endrow">
          <small>© {new Date().getFullYear()} L.O.K</small>
          <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
        </div>
      </footer>
    </div>
  );
}
