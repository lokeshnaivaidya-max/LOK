import React, { useEffect, useRef, useState } from 'react';
import { PUBLIC_SHOWCASE_BRANDS, PublicBrandMark } from '../branding/LokBrandMark';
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
    <div ref={film} className="lok-story">
      <div id="pin">
        <header>
          {link('/', 'L.O.K', 'story-brand')}
          <div className="story-actions">
            {link('/help', 'Help', 'direct')}
            <ThemeToggle />
            {link(target, isAuthenticated ? 'Open vault ↗' : 'Sign in ↗', 'screenplay')}
          </div>
        </header>
        <canvas id="world" aria-hidden="true" />
        <main id="frames">
          <div className="shot">
            <div className="over">L.O.K　 /　 Password manager</div>
            <h1>
              Your entire
              <br />
              <i>digital life.</i>
            </h1>
            <button className="screenplay" id="start">
              ▶　 Play story
            </button>
          </div>
          <div className="shot">
            <div className="over">Different accounts. Different passwords.</div>
            <h2>
              Too much
              <br />
              <i>to remember.</i>
            </h2>
          </div>
          <div className="shot seal">
            <h2>
              One place. <i>Only yours.</i>
            </h2>
          </div>
          <div className="shot collection">
            <div className="over">Inside a sample vault</div>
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
            {link(target, isAuthenticated ? 'Open my vault ↗' : 'Sign in to L.O.K ↗', 'textlink')}
          </div>
          <div className="shot encryption">
            <div className="over">Device-side encryption</div>
            <h2>
              Even we <i>can’t read it.</i>
            </h2>
            <div id="cryptobox">
              <div>Sample login · GitHub</div>
              <div id="bits">••••••••••••••••••••••</div>
              <button className="textlink" id="again">
                Encrypt sample again ↻
              </button>
            </div>
            <p>Your device encrypts the entry before it syncs.</p>
          </div>
          <footer className="shot closeup">
            <h2 className="sr-only">L.O.K</h2>
            <div className="over">Lock.　Organize.　Keep.</div>
            <div id="signoff">
              {link(target, isAuthenticated ? 'Open vault ↗' : 'Get started ↗', 'screenplay')}
              <nav className="story-links" aria-label="Footer">
                {footerLinks.map(([label, to]) => link(to, label))}
                <button onClick={onOpenCookiePreferences}>Cookie preferences</button>
                {link(isAuthenticated ? '/vault?view=generator' : '/auth', 'Generator')}
              </nav>
              <div className="copyright">
                © {new Date().getFullYear()} L.O.K <button id="replay">Replay story ↑</button>
              </div>
            </div>
          </footer>
        </main>
        <div id="deck">
          <button id="play">▶ Play</button>
          <span id="timecode">00:00</span>
          <input
            type="range"
            min="0"
            max="5000"
            step="1"
            defaultValue="0"
            id="scrub"
            aria-label="Story position"
          />
          <span id="part">01 / 06</span>
          <button id="prev" aria-label="Previous scene">
            ←
          </button>
          <button id="next" aria-label="Next scene">
            →
          </button>
        </div>
      </div>
    </div>
  );
}
