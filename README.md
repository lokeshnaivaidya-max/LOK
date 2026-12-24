<div align="center">

<img src="public/brand/logo.png" alt="L.O.K official logo" width="96" />

# L.O.K — Lock. Organize. Keep.

**Your entire digital life. One encrypted vault.**

A browser-based password manager for website logins, API keys, Wi-Fi credentials, private notes and recovery codes. Decrypt your vault on your device using a personal passphrase, independent of your Google or GitHub sign-in.

[Live website](https://lok-snowy.vercel.app/) · [Try the vault preview](https://lok-snowy.vercel.app/help#vault-preview) · [Security whitepaper](docs/SECURITY_WHITEPAPER.md) · [Help & support](https://lok-snowy.vercel.app/help)

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Three.js](https://img.shields.io/badge/Three.js-r180-111111?style=flat-square&logo=three.js&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite_8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

## Product screenshots

Captured from the live L.O.K website on December 24, 2026. These are real public interface screenshots, not mockups; the vault preview uses fictional, read-only entries.

### Landing — black theme

![L.O.K black theme landing page with floating digital credentials](docs/screenshots/lok-landing-dark.jpg)

### Landing — white theme

![L.O.K white theme landing page with floating digital credentials](docs/screenshots/lok-landing-light.jpg)

### Inside the vault

![L.O.K public interactive vault preview with three fictional credentials, search and filters](docs/screenshots/lok-vault-preview.jpg)

The [interactive preview](https://lok-snowy.vercel.app/help#vault-preview) uses the application's credential list and details components. Search, select, reveal or copy sample data without an account. Nothing is saved or synced.

### Sign-in and security

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://lok-snowy.vercel.app/auth"><img src="docs/screenshots/lok-sign-in.jpg" alt="L.O.K welcome screen with Google and GitHub sign-in" width="100%" /></a>
      <strong>Account sign-in</strong><br />Google or GitHub authentication, separate from the vault passphrase.
    </td>
    <td width="50%" valign="top">
      <a href="https://lok-snowy.vercel.app/security"><img src="docs/screenshots/lok-security.jpg" alt="L.O.K security and privacy documentation" width="100%" /></a>
      <strong>Security and privacy</strong><br />Device-side protection, recovery guidance and technical documentation.
    </td>
  </tr>
</table>

## Features

| Area | What L.O.K offers |
| --- | --- |
| Personal vault | Website logins, API keys, Wi-Fi credentials, secure notes, recovery codes, payment card summaries (CVV codes excluded), custom collections and encrypted password history |
| Organization | Search, favorites, recent entries, category filters, recognizable service icons and quick copy |
| Password generator | Random passwords and passphrases generated locally with Web Crypto randomness |
| Security center | Weak, reused, aging and optionally exposed password checks |
| Account security | Google/GitHub OAuth, optional authenticator-app MFA, session management, security activity and email alerts |
| Vault protection | Separate passphrase, masked secrets, inactivity locking and cross-tab lock/sign-out signals |
| Recovery | Offline recovery key, optional compatible device-passkey recovery and verified email recovery authorization |
| Import and backup | Local CSV/JSON password imports, duplicate detection, and independently encrypted backup export and restore |
| Interface | Responsive black and white themes, Three.js-assisted motion, keyboard shortcuts and a public, fictional vault preview |

### Getting started

1. Sign in with Google or GitHub.
2. Create a separate, strong vault passphrase and safely save your recovery options outside the vault.
3. Add a login, generate a password, or organize an existing credential.

Use the same account and vault passphrase to access synced entries on another device. Account sign-in alone cannot decrypt them.

## Technology stack

L.O.K is a full-stack, browser-based application. The frontend handles the vault interface and local encryption; the serverless backend handles authorized account and data operations; Supabase provides authentication and the PostgreSQL database.

Versions below are the dependency requirements declared in [package.json](package.json). See [bun.lock](bun.lock) for locked dependency versions.

### Programming languages & web technologies

| Language / technology | Role in L.O.K | Source |
| --- | --- | --- |
| **TypeScript (TS)** — 7.0+ | Primary programming language for vault models, encryption utilities, validation, synchronization, API handlers and tests. | [src/lib](src/lib), [api](api), [tests](tests) |
| **TSX (TypeScript + JSX)** | React component syntax for reusable UI, pages, forms, modals, authentication screens and the vault dashboard. | [App.tsx](src/App.tsx), [components](src/components) |
| **JavaScript (ES modules)** | Three.js scene calculations, floating characters, scroll-based visual storytelling, vault wave artwork, browser theme initialization, Manifest V3 companion and network-only service worker. | [story.js](src/components/landing/story.js), [vaultWave.js](src/components/vault/vaultWave.js), [theme-init.js](public/theme-init.js), [extension](extension), [sw.js](public/sw.js) |
| **SQL / PL/pgSQL** | PostgreSQL tables, relationships, constraints, triggers, RLS policies and transactional database functions. | [Supabase migrations](supabase/migrations) |
| **HTML5** | Document structure, application entry point and build-time prerendered public pages. | [index.html](index.html), [prerender-seo.ts](scripts/prerender-seo.ts) |
| **CSS3** | Responsive layouts, typography, black/white themes, component styling and custom motion. | [index.css](src/index.css), [gallery.css](src/components/vault/gallery.css), [story.css](src/components/landing/story.css) |

### Frontend development

| Framework / library | Declared version | What it powers |
| --- | --- | --- |
| **React & React DOM** | ^19.0.1 | Component-driven architecture, state, reusable views and rendering the application in the browser. |
| **Vite** | ^8.3.0 | Development server, production bundling and optimized JavaScript/CSS assets. |
| **Vite React plugin** | ^6.1.1 | React and JSX integration with the Vite build. |
| **Tailwind CSS** | ^4.3.3 | Utility-based styling, responsive breakpoints and dark-mode styling; integrated using the Tailwind Vite plugin. |
| **Lucide React** | ^0.546.0 | Consistent icons for navigation, search, credential actions and security settings. |
| **Fontsource** | 5.3 series | Self-hosted Cinzel, Lato, Instrument Serif, Inter and Geist Mono typography. |

The interface includes a custom React router, credential cards, editable forms, collection filters, live search, settings, support pages and theme switching.

**Key source:** [App.tsx](src/App.tsx) · [Router](src/hooks/useRouter.ts) · [Vault dashboard](src/components/vault/VaultDashboard.tsx) · [Credential list](src/components/vault/CredentialList.tsx) · [Theme styles](src/index.css)

### 3D, animation & visual design

| Technology | Declared version | How it is used |
| --- | --- | --- |
| **Three.js** | 0.180.0 (r180) | Perspective cameras, 3D positions, projection matrices and scene groups for the floating-character landing experience and animated vault wave artwork. |
| **Canvas 2D API** | Browser-native | Renders the projected visual elements onto canvases. The landing artwork uses fictional labels and public brand assets, not real vault data. |
| **Motion (React)** | ^12.23.24 | Page transitions, theme transitions, dialogs, interface animation and reduced-motion support. |
| **CSS animations & transitions** | Browser-native | Theme colors, responsive visual layouts and component-level interaction styling. |

**Key source:** [Landing scene](src/components/landing/story.js) · [Vault artwork](src/components/vault/vaultWave.js) · [Theme toggle](src/components/ThemeToggle.tsx)

GSAP (^3.15.1) also appears in the manifest and Vite configuration. The current animation modules use Three.js, Canvas 2D, Motion and CSS; GSAP is not claimed as an active animation implementation.

### Backend, authentication & email

| Technology | Declared version / role | What it powers |
| --- | --- | --- |
| **Node.js** | Server-side runtime | TypeScript serverless handlers, request processing and server-only cryptographic operations. |
| **Vercel Functions** (`@vercel/node`) | ^38.0.0 | Authorized data gateway and bootstrap, vault configuration, OTP verification, recovery, email and account deletion endpoints. |
| **Supabase JavaScript SDK** | ^2.120.0 | Google/GitHub OAuth, session lifecycle, authenticator-app MFA and authenticated data access. |
| **Zod** | ^4.6.7 | Form/input validation and server API request schemas. |
| **Nodemailer** | ^10.6.5 | SMTP transport for branded welcome, verification and security notification emails. |
| **QRCode** | ^1.5.4 | QR codes for authenticator-app enrollment. |

**Key source:** [Serverless API](api) · [Supabase client](src/lib/supabase/client.ts) · [Data gateway](api/client-data.ts) · [Email templates](src/lib/email/templates.ts)

### Database & synchronization

| Technology | How it is used |
| --- | --- |
| **Supabase PostgreSQL** | Stores encrypted vault entries, wrapped-key configuration, encrypted collections, preferences, session records and security activity. |
| **Row Level Security (RLS)** | Applies account ownership and configured authorization restrictions at the database layer. |
| **SQL migrations & PL/pgSQL functions** | Define the database schema, constraints, active-session verification, MFA enforcement and atomic operations. |
| **Vault synchronization layer** | Loads and saves encrypted data, handles revisions and detects synchronization conflicts. |

**Key source:** [Database migrations](supabase/migrations) · [Vault synchronization](src/lib/supabase/vaultSync.ts)

### Browser-native security & application utilities

| Technology / module | Purpose |
| --- | --- |
| **Web Crypto API** | Client-side encryption and decryption, key derivation and secure random password generation. |
| **WebAuthn PRF** | Optional local device-assisted recovery on compatible authenticators. |
| **Node.js Crypto** | Server-side verification-code generation and HMAC-based challenge verification. |
| **Browser storage & communication APIs** | Theme preferences, encrypted device recovery storage and cross-tab session/lock signaling. |
| **Local search & import utilities** | Search unlocked entries in memory, match recognized services, import supported password exports and detect duplicates. |

**Key source:** [Crypto modules](src/lib/crypto) · [Search](src/lib/search) · [Password import](src/lib/vault/passwordImport.ts)

For cryptographic parameters and the full threat model, see the [security whitepaper](docs/SECURITY_WHITEPAPER.md).

### Build, testing & deployment

| Tool | Declared version / role | Usage |
| --- | --- | --- |
| **TypeScript compiler** | ^7.0.2 | Type checking for frontend and serverless APIs. |
| **tsx** | ^4.21.0 | Executes TypeScript scripts and test files. |
| **Node.js test runner** | Built-in | Automated tests for crypto, password imports, recovery, authentication, validation and UI logic. |
| **Bun** | Package manager | Repository dependency lockfile and reproducible dependency installation. |
| **Vite + custom SEO scripts** | Build pipeline | Generates the production frontend, prerendered public pages, sitemap and metadata. |
| **Vercel** | Deployment platform | Hosts the frontend and serverless functions; configures routes and response security headers. |
| **Git & GitHub** | Source control | Tracks application code, database migrations, documentation and releases. |

**Key source:** [Build config](vite.config.ts) · [TypeScript config](tsconfig.json) · [Tests](tests) · [Scripts](scripts) · [Vercel config](vercel.json)

## Security & privacy

- Vault entries are encrypted in your browser before synchronization.
- Google or GitHub sign-in identifies your account; a separate vault passphrase unlocks your encrypted entries.
- Optional authenticator MFA, session revocation and encrypted backups add protection.
- If you forget your passphrase, an enrolled compatible device passkey or offline recovery key is required after account and email verification. Email alone cannot unlock your vault.

L.O.K has not undergone an independent security audit. If all decryption and recovery options are lost, L.O.K cannot unlock the existing vault.

[Security whitepaper](docs/SECURITY_WHITEPAPER.md) · [Security documentation](SECURITY.md) · [Recovery guide](docs/VAULT_RECOVERY.md)

## Repository structure

```text
LOK/
├── src/
│   ├── components/       Landing, authentication, vault and public pages
│   ├── hooks/            Application state and browser hooks
│   ├── lib/              Crypto, Supabase, email, validation and vault logic
│   └── index.css         Themes, UI styles and typography
├── api/                  Vercel TypeScript serverless API handlers
├── supabase/migrations/  SQL schema, security policies and database functions
├── public/               Brand assets and public static files
├── scripts/              Build, prerender and verification tooling
├── tests/                Node test runner / TypeScript test suites
├── docs/                 Security, deployment, recovery and screenshot assets
├── package.json
├── vite.config.ts
└── vercel.json
```

## Development & deployment

For authorized development, install a compatible Node.js runtime and Bun. The repository tracks `bun.lock`, so install the locked dependencies before starting Vite:

```bash
bun install --frozen-lockfile
npm run dev
```

Verification and production build:

```bash
npm run lint
npm test
npm run build
# All three checks
npm run security:check
```

The frontend builds to `dist/` with Vite and public-page prerendering. A complete vault deployment needs the Vercel API functions, Supabase migrations, OAuth provider configuration and SMTP setup; the standalone Vite server is not a complete backend.

Never commit environment secrets, service-role keys, SMTP credentials, OTP HMAC secrets or real vault data. Keep server-only secrets off the frontend.

| Guide | Link |
| --- | --- |
| Deployment | [Vercel deployment](docs/VERCEL_DEPLOYMENT.md) |
| Authentication | [OAuth](docs/OAUTH_SETUP.md) · [MFA](docs/MFA_SETUP.md) |
| Transactional email | [SMTP & email](docs/SMTP_AND_EMAIL_SETUP.md) |
| Vault import & recovery | [Password import](docs/PASSWORD_IMPORT.md) · [Vault recovery](docs/VAULT_RECOVERY.md) |
| Security operations | [Security setup](docs/SECURITY_SETUP.md) · [Incident response](docs/INCIDENT_RESPONSE.md) · [Firewall](docs/VERCEL_FIREWALL_SETUP.md) |

## Roadmap

### Enhancement review candidate

The repository includes the homepage interactive demo, [public generator implementation](src/components/vault/PublicGeneratorPage.tsx), dashboard and health improvements, a network-only PWA configuration, and the [L.O.K Chromium companion prototype](extension/README.md). The companion requires the matching deployed vault bridge and an unlocked L.O.K web vault tab. It has not passed independent browser/security acceptance and is not available in an extension marketplace. Use fictional accounts for testing; do not rely on the prototype for real credentials.

Planned: native Android application, independently reviewed biometric-assisted unlocking and encrypted sharing, Firefox support validation, and expense/budget/income tracking. See the [pre-push implementation review](docs/LOK_ENHANCEMENT_REVIEW.md) for test results and release-readiness limitations.

## Support & licensing

- Website: [lok-snowy.vercel.app](https://lok-snowy.vercel.app/)
- [Help center](https://lok-snowy.vercel.app/help) · [Contact](https://lok-snowy.vercel.app/contact)
- Security issues: [private reporting form](https://lok-snowy.vercel.app/contact#security-report) or [lokvaultsafe@gmail.com](mailto:lokvaultsafe@gmail.com). Do not include actual passwords, passphrases, recovery keys, OTPs or API keys in reports.
- [Privacy](https://lok-snowy.vercel.app/privacy) · [Terms](https://lok-snowy.vercel.app/terms) · [Copyright](https://lok-snowy.vercel.app/copyright)

**© 2026 L.O.K. All rights reserved.** The source is publicly reviewable; the repository's [LICENSE](LICENSE) is a proposed proprietary notice pending owner approval, not an open-source license. Third-party components maintain their respective licenses; see [third-party notices](THIRD_PARTY_NOTICES.md). Third-party marks are used for identification, not affiliation or endorsement.
