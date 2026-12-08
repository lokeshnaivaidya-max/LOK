# LOK — Lock. Organize. Keep.

A personal zero-knowledge password and credential vault built with React, TypeScript, Tailwind CSS, Web Crypto API (`AES-256-GCM` + `PBKDF2-SHA256`), and Supabase PostgreSQL with Row Level Security.

- **Website**: https://lok-snowy.vercel.app
- **Repository**: https://github.com/lokeshnaivaidya-max/LOK
- **Official Support**: lokvaultsafe@gmail.com

## Implemented Architecture

- **Zero-Knowledge Client Encryption**: Every credential payload and custom collection is encrypted locally in the browser using `AES-256-GCM` with a unique 96-bit random IV and Authenticated Additional Data (AAD) bound to the user ID, record type, record ID, and encryption version.
- **Two-Layer Access Model**:
  1. **Account Authentication**: Supabase OAuth (`Google` and `GitHub` only) via PKCE (`/auth/callback`).
  2. **Vault Decryption**: A separate client-side Vault Passphrase derives a Key Encryption Key (`PBKDF2-SHA256`, 600,000 iterations, random 128-bit salt) to unwrap the user's randomly generated 256-bit Vault Encryption Key strictly in memory.
- **Three-Panel Workspace**: Navigation sidebar (11 built-in categories + custom collections + tools), searchable credential list, and masked-by-default credential detail panel with automatic re-masking timers.
- **Local Smart Search (`Cmd/Ctrl + K`)**: Fullscreen keyboard-driven search supporting natural-language intent parsing (`"Find my GitHub credentials"`, `"Show Wi-Fi passwords"`, `"Show developer API keys"`) strictly over in-memory decrypted records.
- **Cryptographic Password Generator**: Unbiased rejection sampling over `crypto.getRandomValues()` with random password and passphrase modes.
- **Security Center & Encrypted Backups**: In-memory weak, reused, and aging credential analysis plus standalone `.lok-backup.json` encrypted export/import.

## Project Structure

- `src/components/branding/` — Official LOK brand logo and local service icons
- `src/components/landing/` — Sketchbook editorial landing page, interactive demonstrations, and cinematic footer
- `src/components/legal/` — Editorial Privacy Policy, Terms of Use, Cookie Policy, Security, and Contact pages
- `src/components/errors/` — Branded 404, 403, offline, authentication, sync, and application error pages
- `src/components/privacy/` — Cookie & browser storage preferences notice and controls
- `src/components/auth/` — Google and GitHub OAuth sign-in and `/auth/callback` PKCE handler
- `src/components/vault/` — Onboarding, vault unlock, three-panel dashboard, smart search, generator, security center, and settings
- `src/components/motion/` — Masked headline reveals, magnetic buttons, and scramble cipher reveals
- `src/lib/crypto/` — AES-256-GCM encryption, key wrapping, passphrase rotation, backup export/import, and password generator
- `src/lib/supabase/` — Supabase client wrapper and revision-checked encrypted cloud sync
- `src/lib/search/` — Local natural-language vault search index
- `src/lib/security/` — Local password health analyzer and Zod input/URL validation
- `supabase/migrations/` — Complete PostgreSQL schema, triggers, revision sync RPC, and RLS policies
- `public/brand/` — Official LOK logo assets
- `tests/` — Unit tests for cryptography, tampering, key rotation, backups, password generation, search, and RLS SQL verification
- `docs/` — OAuth setup, Custom SMTP & email template setup, and Vercel deployment documentation

## Environment Variables

Configure `.env.local` (never commit secrets) or Vercel Environment Variables:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_SITE_URL=
```

## Local Development & Verification

```bash
npm install
npm run dev
npm run lint
npm run build
npm run test:node
```

## Documentation

- [Security Model & Threat Limitations](SECURITY.md)
- [Supabase & OAuth Provider Setup](docs/OAUTH_SETUP.md)
- [Supabase Custom SMTP & Email Templates](docs/SMTP_AND_EMAIL_SETUP.md)
- [Vercel Deployment Guide](docs/VERCEL_DEPLOYMENT.md)
