<div align="center">

<br />

<img src="public/brand/logo.png" alt="LOK official logo" width="88" />

# LOK — Lock. Organize. Keep.

**A calm, zero-knowledge personal password manager and encrypted digital vault.**

Your passwords, API keys, private notes, Wi-Fi details, and recovery codes are encrypted locally in your browser before anything is synchronized.

<p>
  <a href="https://lok-snowy.vercel.app/">Live Website</a>
  &nbsp;&middot;&nbsp;
  <a href="#product-screenshots">Product Screenshots</a>
  &nbsp;&middot;&nbsp;
  <a href="#features">Features</a>
  &nbsp;&middot;&nbsp;
  <a href="#security-overview">Security Overview</a>
  &nbsp;&middot;&nbsp;
  <a href="https://lok-snowy.vercel.app/contact#security-report">Report an Issue</a>
</p>

</div>

---

## About LOK

**LOK** (*Lock. Organize. Keep.*) is built to give ordinary people a quiet, trustworthy home for their everyday digital credentials—without exposing plaintext secrets to any server or cloud database.

Every login, private note, developer API key, Wi-Fi password, and payment card summary is sealed directly on your device using browser-native Web Crypto encryption. What leaves your browser is authenticated ciphertext paired with minimal non-sensitive sync structure.

### Two-Layer Access Model

1. **Account Sign-In** — Sign in cleanly with **Google** or **GitHub** to identify your workspace and synchronize encrypted data across devices.
2. **Personal Vault Passphrase** — Unlock your vault locally using a separate passphrase (and optional authenticator app two-factor protection) that only you know and that never travels to the server in plaintext.

---

## Technology Stack

### Frontend

<table>
  <tr>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="28" height="28" alt="React" />
      <br /><strong>React 19</strong>
      <br /><sub>Component UI</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitejs/vitejs-original.svg" width="28" height="28" alt="Vite" />
      <br /><strong>Vite</strong>
      <br /><sub>Build &amp; Prerender</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="28" height="28" alt="TypeScript" />
      <br /><strong>TypeScript</strong>
      <br /><sub>Strict Typing</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" width="28" height="28" alt="Tailwind CSS" />
      <br /><strong>Tailwind CSS</strong>
      <br /><sub>Editorial Styling</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.simpleicons.org/lucide/F56565" width="28" height="28" alt="Lucide React" />
      <br /><strong>Lucide React</strong>
      <br /><sub>Interface Icons</sub>
    </td>
  </tr>
</table>

### Backend &amp; Database

<table>
  <tr>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/supabase/supabase-original.svg" width="28" height="28" alt="Supabase" />
      <br /><strong>Supabase</strong>
      <br /><sub>OAuth, MFA &amp; Sync</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="28" height="28" alt="PostgreSQL" />
      <br /><strong>PostgreSQL</strong>
      <br /><sub>Row Level Security</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/vercel/FFFFFF" />
        <img src="https://cdn.simpleicons.org/vercel/111111" width="28" height="28" alt="Vercel Functions" />
      </picture>
      <br /><strong>Vercel Functions</strong>
      <br /><sub>Protected API Routes</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.simpleicons.org/zod/3E67B1" width="28" height="28" alt="Zod" />
      <br /><strong>Zod</strong>
      <br /><sub>Schema Validation</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.simpleicons.org/nodemailer/22B573" width="28" height="28" alt="Nodemailer" />
      <br /><strong>Nodemailer</strong>
      <br /><sub>Security Alerts &amp; OTP</sub>
    </td>
  </tr>
</table>

### Animation &amp; Design

<table>
  <tr>
    <td align="center" width="175">
      <img src="https://cdn.simpleicons.org/greensock/88CE02" width="28" height="28" alt="GSAP" />
      <br /><strong>GSAP &amp; ScrollTrigger</strong>
      <br /><sub>Editorial Motion</sub>
    </td>
    <td align="center" width="175">
      <strong>Motion</strong>
      <br /><sub>UI Transitions</sub>
    </td>
    <td align="center" width="175">
      <strong>Fontsource</strong>
      <br /><sub>Inter, Instrument Serif &amp; Geist Mono</sub>
    </td>
    <td align="center" width="175">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/simpleicons/FFFFFF" />
        <img src="https://cdn.simpleicons.org/simpleicons/111111" width="28" height="28" alt="Simple Icons" />
      </picture>
      <br /><strong>Simple Icons &amp; Brand Kit</strong>
      <br /><sub>Recognizable Service Marks</sub>
    </td>
  </tr>
</table>

### Development &amp; Deployment

<table>
  <tr>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="28" height="28" alt="Node.js" />
      <br /><strong>Node.js Test Runner</strong>
      <br /><sub>Security &amp; Crypto Suites</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vitest/vitest-original.svg" width="28" height="28" alt="Vitest" />
      <br /><strong>Vitest</strong>
      <br /><sub>Unit Testing</sub>
    </td>
    <td align="center" width="140">
      <img src="https://cdn.simpleicons.org/tsx/3178C6" width="28" height="28" alt="TSX" />
      <br /><strong>TSX</strong>
      <br /><sub>Scripts &amp; Prerendering</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/express/FFFFFF" />
        <img src="https://cdn.simpleicons.org/express/111111" width="28" height="28" alt="Express" />
      </picture>
      <br /><strong>Express</strong>
      <br /><sub>Server Runtime</sub>
    </td>
    <td align="center" width="140">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://cdn.simpleicons.org/vercel/FFFFFF" />
        <img src="https://cdn.simpleicons.org/vercel/111111" width="28" height="28" alt="Vercel" />
      </picture>
      <br /><strong>Vercel</strong>
      <br /><sub>Hosting &amp; Security Headers</sub>
    </td>
  </tr>
</table>

---

## Product Screenshots

All screenshots below are captured directly from the live LOK web application.

<div align="center">

### Editorial Landing Experience

<img src="docs/screenshots/hero-overview.png" alt="LOK hero showcase — Lock. Organize. Keep." width="100%" />

</div>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/encryption-showcase.png" alt="Interactive device-side encryption demonstration" width="100%" />
      <p align="center"><strong>Device-Side Encryption Preview</strong><br /><sub>Interactive illustration showing credentials protected on your device before cloud sync.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/organize-collections.png" alt="Structured personal collections stream" width="100%" />
      <p align="center"><strong>Clean Organization</strong><br /><sub>Accounts, banking logins, networks, and private notes organized into collections.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/search-and-companion.png" alt="Instant command search and mobile companion preview" width="100%" />
      <p align="center"><strong>Instant Search &amp; Handheld Companion</strong><br /><sub>Quick keyword lookup paired with an uncluttered mobile list preview.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/two-layer-access.png" alt="Two-layer access steps: Sign in, unlock vault, access anywhere" width="100%" />
      <p align="center"><strong>Two-Layer Access Flow</strong><br /><sub>Account authentication paired with a private personal passphrase.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/security-architecture.png" alt="LOK Security Architecture page" width="100%" />
      <p align="center"><strong>Security Architecture Page</strong><br /><sub>Transparent documentation of key hierarchy, AAD binding, and trust boundaries.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/help-center.png" alt="LOK Help Center & Answers page" width="100%" />
      <p align="center"><strong>Help Center &amp; Answers</strong><br /><sub>Plain-language guides covering sync, backups, imports, and recovery boundaries.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/mobile-responsive.png" alt="LOK responsive mobile layout" width="240" />
      <p align="center"><strong>Mobile Responsive Viewport</strong><br /><sub>Clean editorial layout adapted for smaller screens.</sub></p>
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/editorial-footer.png" alt="LOK editorial footer and brand monogram" width="100%" />
      <p align="center"><strong>Editorial Footer &amp; Legal Transparency</strong><br /><sub>Direct links to Security, Privacy Policy, Terms of Use, Help, and Support.</sub></p>
    </td>
  </tr>
</table>

---

## Features

### Personal Vault

- **Structured Entry Types** — Store website logins, developer API keys, Wi-Fi network credentials, payment card summaries (card CVV security codes are intentionally never stored), and private notes across 11 built-in categories and custom collections.
- **Instant Local Search (`Cmd / Ctrl + K`)** — Filter decrypted entries in memory with natural-language intent support (for example, developer keys, banking logins, or Wi-Fi passwords).
- **Cryptographic Password Generator** — Generate high-entropy random passwords and diceware-style passphrases using unbiased rejection sampling over `crypto.getRandomValues()`.
- **Encrypted Backups &amp; Imports** — Export and restore standalone `.lok-backup.json` encrypted archives, or import existing password CSV files locally from Chrome, Edge, Firefox, Bitwarden, and 1Password.
- **Per-Item Password History** — Retain historical versions encrypted inside each item's payload.

### Security &amp; Privacy

- **Zero-Knowledge Browser Encryption** — Vault payloads and custom collections are encrypted locally with `AES-256-GCM`, unique 96-bit IVs, and Authenticated Additional Data (AAD) bound to user and record identifiers.
- **Strong Key Derivation** — Passphrases derive a 256-bit Key Encryption Key using `PBKDF2-SHA256` (`600,000` iterations) to unwrap a randomly generated 256-bit Vault Encryption Key strictly in memory.
- **Masked-by-Default Workspace &amp; Auto-Lock** — Sensitive fields stay hidden until revealed, clear automatically on inactivity or tab close, and synchronize lock/sign-out signals across tabs via `BroadcastChannel`.
- **Privacy-Preserving Breach Check** — Weak, reused, aging, and compromised password health checks run locally; compromised lookup queries use a 5-character SHA-1 prefix only (`k`-anonymity).
- **Server-Backed Account &amp; Recovery Controls** *(active when backed by deployed database migrations and email transport)* — Google and GitHub OAuth sign-in, authenticator app TOTP MFA enforcement (`AAL2`), Personal Recovery Key atomic passphrase reset paired with 6-digit email verification, active session management and revocation, and security alert emails.

### User Experience

- **Calm Editorial Interface** — Focused three-panel desktop vault layout (`Sidebar`, `List`, `Detail`) and clean mobile responsiveness with zero third-party analytics or advertising trackers.
- **Cross-Platform Keyboard Shortcuts** — Centralized keyboard shortcuts (`Cmd/Ctrl+K`, `Alt+N`, `Alt+L`, `Alt+G`, `Alt+F`, `Alt+H`, `Alt+T`, `Cmd/Ctrl+S`, `Cmd/Ctrl+Enter`, `Shift+?`, and `Esc`) across Windows, macOS, and Linux while preserving native browser reload shortcuts (`Cmd/Ctrl+R`) and respecting active text inputs.
- **Static SEO &amp; Policy Transparency** — Dedicated prerendered pages for Security Architecture, Help Center, Privacy Policy, Cookie Policy, Terms of Use, Acceptable Use Policy, Disclaimer, Copyright &amp; IP, and Contact.

---

## Security Overview

LOK is engineered around a strict separation between **account authentication** and **vault decryption**:

- **Zero Server Knowledge of Secrets** — Neither your vault passphrase, your Personal Recovery Key, nor your decrypted credentials are stored on or readable by the server.
- **Personal Recovery Kit &amp; Explicit Recovery Limits** — During setup you can record an offline Personal Recovery Key (`LOK-XXXX-...`) to rewrap access if you forget your passphrase. Email verification codes alone can never unlock vault ciphertext; **losing both your vault passphrase and your Personal Recovery Key without an exported `.lok-backup.json` backup makes encrypted vault contents permanently unrecoverable**.
- **Server-Enforced Integrity &amp; Audit Status** — Database Row Level Security, revoked-session enforcement, and atomic recovery transactions protect synced records. As with any web-based client encryption tool, LOK relies on browser runtime integrity and has not yet undergone an independent third-party cryptographic security audit.

Read full technical specifications and legal notices:

- [Security Architecture Specification (`SECURITY.md`)](SECURITY.md)
- [Web Security Overview](https://lok-snowy.vercel.app/security)
- [Privacy Policy](https://lok-snowy.vercel.app/privacy)
- [Terms of Use](https://lok-snowy.vercel.app/terms)
- [Copyright &amp; Intellectual Property](https://lok-snowy.vercel.app/copyright)

---

## Roadmap (Planned, Not Yet Released)

The following capabilities are planned for future iterations and are **not currently implemented**:

- Expense tracker
- Budget planner
- Income and savings tracking
- Progressive Web App (PWA) installability
- Native Android application
- Browser extension for autofill

---

## Licensing, Copyright &amp; Repository Confidentiality

**© 2026 LOK. All rights reserved.**

The original source code, branding, illustrations, visual assets, written content and creative design elements owned by LOK are protected under applicable intellectual property laws. Unauthorized reproduction, redistribution, modification or commercial use is prohibited except where permitted by applicable law or relevant licenses.

- **Proposed Source License**: See [`LICENSE`](LICENSE) (proposed proprietary all-rights-reserved terms pending owner approval).
- **Open-Source &amp; Font Attributions**: See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). All bundled open-source dependencies remain governed by their respective licenses.
- **Repository Visibility**: If proprietary source confidentiality is required, consider switching this GitHub repository to **private** after verifying Vercel Git integration access and production build compatibility.

---

## Project Information

- **Production Website**: [https://lok-snowy.vercel.app/](https://lok-snowy.vercel.app/)
- **Source Repository**: [https://github.com/lokeshnaivaidya-max/LOK](https://github.com/lokeshnaivaidya-max/LOK)
- **Copyright &amp; IP Policy**: [https://lok-snowy.vercel.app/copyright](https://lok-snowy.vercel.app/copyright)
- **Official Support, IP &amp; Security Contact**: [lokvaultsafe@gmail.com](mailto:lokvaultsafe@gmail.com) ([Report Form](https://lok-snowy.vercel.app/contact#security-report))

*Third-party company names, product logos, service marks, and trademarks displayed in LOK belong strictly to their respective owners and are used solely for identification. Their appearance does not imply affiliation, sponsorship, endorsement, or ownership.*
