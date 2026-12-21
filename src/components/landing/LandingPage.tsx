import { HEADLINE, INTRO, STEPS, ANSWERS, SECURITY_WHITEPAPER_URL, PUBLIC_SOURCE_URL } from '../../lib/seo/home';
import React, { useEffect, useRef, useState } from 'react';
import { LokBrandLogo, PUBLIC_SHOWCASE_BRANDS, PublicBrandMark } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { mountStory } from './story.js';
import './story.css';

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
  const target = isAuthenticated ? '/vault' : '/auth';
  useEffect(() => {
    if (film.current) return mountStory(film.current, logos);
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
            <LokBrandLogo size="md" />
          </a>
          <div className="story-actions">
            <a href="#guide">How it works</a>
            {link('/help', 'Help', 'direct')}
            <ThemeToggle />
            {link(target, isAuthenticated ? 'Open vault ↗' : 'Sign in ↗', 'screenplay')}
          </div>
        </header>
      </div>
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
        <div className="over">L.O.K / Getting started</div>
        <h2>
          Inside your <i>vault.</i>
        </h2>
        <div className="steps">
          {STEPS.map(([title, body], i) => (
            <article key={title}>
              <span className="over">0{i + 1} / 03</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
        <a href="/help#vault-preview" className="textlink">Try the vault preview ↗</a>
        <div className="answers">
          <div>
            <div className="over">Security & recovery</div>
            <h2>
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
        </div>
      </section>
      <footer className="endpage">
        <div className="endrow">
          <div>
            <div className="footer-mark">
              <LokBrandLogo size="lg" />
              <strong>L.O.K</strong>
            </div>
            <p>Lock. Organize. Keep.</p>
          </div>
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
                link(isAuthenticated ? '/vault?view=generator' : '/auth', 'Password generator')}
              {i === 1 && <button onClick={onOpenCookiePreferences}>Cookie preferences</button>}
            </div>
          ))}
        </nav>
        <div className="endrow">
          <small>© {new Date().getFullYear()} L.O.K</small>
          <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
        </div>
      </footer>
    </div>
  );
}
