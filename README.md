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

The following stack is based on the repository's actual source and [package manifest](package.json), not on template defaults.

### Languages & markup

| Language | Usage |
| --- | --- |
| **TypeScript / TSX** | React components, vault logic, encryption, serverless API handlers, tooling and tests |
| **JavaScript** | Three.js scene and wave animation modules, browser theme initialization |
| **SQL / PostgreSQL** | Database schema, migrations, row-level security policies and transactional functions |
| **CSS** | Tailwind utilities, responsive layouts, themes and custom animation styling |
| **HTML** | Application shell and prerendered public pages |

### Frameworks, libraries & infrastructure

| Technology | Version / role | Usage |
| --- | --- | --- |
| React & React DOM | 19 | Component-based interface |
| Vite | 8 | Development server and production build |
| Tailwind CSS | 4 | UI styling and responsive layouts |
| Three.js | r180 | 3D projection for landing visuals and vault wave artwork, rendered with Canvas 2D |
| Motion | 12 | UI, theme and page transitions |
| Lucide React | 0.546 | Interface icons |
| Fontsource | Self-hosted fonts | Cinzel, Lato, Instrument Serif, Inter and Geist Mono |
| Supabase JS | 2 | Google/GitHub OAuth, TOTP MFA, database access and synchronization |
| PostgreSQL | Supabase | Vault ciphertext, account metadata, RLS policies and database functions |
| Node.js / Vercel Functions | Server-side runtime | Auth/data gateway, OTP, recovery, email and account operations |
| Zod | 4 | Request and input validation |
| Nodemailer | SMTP | Branded transactional emails and verification codes |
| QRCode | 1.5 | Authenticator-app enrollment QR codes |
| Web Crypto API / WebAuthn | Browser APIs | Encryption, key derivation, randomness and optional PRF-based device recovery |
| Node test runner / tsx | Development tools | TypeScript test suites and SEO prerender scripts |
| Vercel | Hosting | Static frontend, serverless APIs, routing and security headers |

GSAP is present in the manifest and Vite configuration, but the current application source uses Motion and Three.js for its animation modules.

## Security architecture

L.O.K separates **account authentication** from **local vault decryption**.

```mermaid
flowchart LR
    A["Google / GitHub sign-in"] --> B["Supabase Auth + optional MFA"]
    B --> C["Authorized sync of encrypted data"]
    P["Separate vault passphrase"] --> K["PBKDF2-HMAC-SHA256"]
    K --> V["Unwrap vault encryption key in browser"]
    V --> D["Encrypt / decrypt vault entries locally"]
    D <-->|"Ciphertext and sync metadata"| C
```

| Cryptographic purpose | Implementation |
| --- | --- |
| Vault encryption key | Random 256-bit AES key |
| Vault item & collection encryption | AES-256-GCM; random 96-bit IV per write, 128-bit authentication tag, record-bound authenticated associated data (AAD) |
| Passphrase-based key derivation | PBKDF2-HMAC-SHA256, 600,000 default iterations, random 128-bit salt |
| Passphrase key wrap | AES-256-GCM |
| Offline recovery | 256-bit random recovery secret; HKDF-SHA256 and AES-256-GCM key wrapping |
| Optional device recovery | WebAuthn PRF with user verification; local AES-256-GCM encrypted recovery-key storage |
| Encrypted backups | Separate backup passphrase, PBKDF2-HMAC-SHA256 and AES-256-GCM |
| Account verification | OAuth with optional TOTP MFA; email OTP uses HMAC-SHA256, expiry, resend and attempt limits |

The backend receives ciphertext, wrapped keys and necessary account/sync metadata, not the plaintext vault entries or passphrase. Database RLS, conditional MFA checks, active-session checks and rate limits add authorization controls. Optional exposed-password checking sends a SHA-1 hash prefix rather than the full password.

**Recovery is not an email-only password reset.** If you forget your passphrase, verify your identity and email code, then use a previously enrolled compatible device passkey (requires the original browser storage) or the offline recovery key. You do not need to memorize the recovery key, but you do need to keep a safe copy outside the vault. If every recovery method is lost, L.O.K cannot decrypt the existing records. A separately encrypted backup and its backup passphrase may restore the data present at export time.

**Audit status:** L.O.K has not undergone an independent third-party security audit. Client-side encryption relies on browser and served-code integrity; it does not protect against every compromised device, extension, or supply-chain attack. Production controls depend on correctly deployed configuration and database migrations.

For the complete parameters, key lifecycle, threat model and limitations, read the [security whitepaper](docs/SECURITY_WHITEPAPER.md), [security documentation](SECURITY.md) and [vault recovery guide](docs/VAULT_RECOVERY.md).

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

For authorized development, install dependencies using a Node.js version compatible with the pinned packages and run:

```bash
npm ci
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

Planned, not advertised as released: browser extension and autofill, native Android application, PWA installability, and expense/budget/income tracking.

## Support & licensing

- Website: [lok-snowy.vercel.app](https://lok-snowy.vercel.app/)
- [Help center](https://lok-snowy.vercel.app/help) · [Contact](https://lok-snowy.vercel.app/contact)
- Security issues: [private reporting form](https://lok-snowy.vercel.app/contact#security-report) or [lokvaultsafe@gmail.com](mailto:lokvaultsafe@gmail.com). Do not include actual passwords, passphrases, recovery keys, OTPs or API keys in reports.
- [Privacy](https://lok-snowy.vercel.app/privacy) · [Terms](https://lok-snowy.vercel.app/terms) · [Copyright](https://lok-snowy.vercel.app/copyright)

**© 2026 L.O.K. All rights reserved.** The source is publicly reviewable; the repository's [LICENSE](LICENSE) is a proposed proprietary notice pending owner approval, not an open-source license. Third-party components maintain their respective licenses; see [third-party notices](THIRD_PARTY_NOTICES.md). Third-party marks are used for identification, not affiliation or endorsement.
