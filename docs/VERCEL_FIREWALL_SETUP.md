# Vercel Firewall & Edge Protection Guide for LOK

This guide describes manual **Vercel Web Application Firewall (WAF)** and Rate Limiting rules designed to complement LOK’s database-backed application rate limits without blocking legitimate authentication, search crawlers, or vault synchronization.

> **Important Deployment Note:** Vercel Firewall custom rules are configured in the Vercel Dashboard under **Project → Security → Firewall** and are **not automatically activated by `vercel.json` alone**. Apply the rules below manually in the Vercel Dashboard for the production project (`lok-snowy.vercel.app`).

---

## 1. Compatibility & Preserve Rules (Never Block These)

Before activating challenge or block rules, ensure the following traffic remains unimpeded:

- **Google & GitHub Sign-In / OAuth Callbacks:** Do not block or rate-limit `/auth` or `/auth/callback` on low burst counts, and allow upstream OAuth redirects from `accounts.google.com` and `github.com`.
- **Search Crawlers & AI Search:** Never block or challenge `Googlebot`, `Bingbot`, `OAI-SearchBot`, or `PerplexityBot` on public routes (`/`, `/security`, `/help`, `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/acceptable-use`, `/copyright`, `/contact`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`).
- **Static Assets & Fonts:** Exempt `/assets/*`, `/brand/*`, `/brands/*`, `/theme-init.js`, and `/manifest.webmanifest` from strict dynamic route rate-limits.
- **Accessibility & Normal Browser Features:** Do not add JavaScript challenges that break keyboard navigation, screen readers, or copy/paste of credentials.

---

## 2. Recommended Custom Firewall Rules (Vercel Hobby / Pro Compatible)

### Rule 1 — Block Hidden Config & Dotfile Probing (`DENY` / `403`)
- **Condition:** Request Path starts with `/.env`, `/.git`, `/.svn`, `/.htaccess`, `/wp-admin`, `/wp-login`, or contains `..`
- **Action:** `Deny` (immediate 403 at edge before invoking serverless functions)

### Rule 2 — Strict Method Guard on Sensitive API Endpoints (`DENY` / `405`)
- **Condition:** Request Path matches `/api/*` AND HTTP Method is NOT `POST` AND NOT `OPTIONS`
- **Action:** `Deny`

### Rule 3 — Edge Rate Limit on Email OTP Issuance (`/api/otp-request`)
- **Condition:** Request Path equals `/api/otp-request` AND HTTP Method equals `POST`
- **Threshold (Hobby custom rule / Pro rate limit):** `> 10` requests per `15 minutes` per IP address
- **Action:** `Rate Limit` / `Challenge` (backs up persistent per-user and per-IP PostgreSQL rate limiting of `3 / 15m` user and `9 / 15m` IP)

### Rule 4 — Edge Rate Limit on OTP Verification (`/api/otp-verify`)
- **Condition:** Request Path equals `/api/otp-verify` AND HTTP Method equals `POST`
- **Threshold:** `> 20` requests per `5 minutes` per IP address
- **Action:** `Rate Limit` (backs up server limit of `5 / 5m` challenge/user and `15 / 5m` IP)

### Rule 5 — Edge Rate Limit on Sensitive Account & Recovery Mutations
- **Condition:** Request Path is one of:
  - `/api/recovery-complete`
  - `/api/delete-account`
  - `/api/send-email`
  - `/api/vault-config`
  - `/api/indexnow`
- **Threshold:** `> 25` requests per `15 minutes` per IP address
- **Action:** `Rate Limit`

### Rule 6 — Cross-Site Browser Request Sanity on State-Changing API Routes
- **Condition:** Request Path matches `/api/*` AND HTTP Method equals `POST` AND Header `Sec-Fetch-Site` equals `cross-site`
- **Action:** `Deny` (mirrors application-level `validateRequestOrigin`)

---

## 3. Managed Rulesets (When Available on Plan)

- Enable Vercel **Bot Protection / Attack Challenge Mode** only during active volumetric incidents rather than permanently, so automated search indexing and assistive tools remain reliable.
- Monitor Firewall Logs in Vercel Dashboard weekly alongside `public.operational_security_events` for sustained spikes on `/api/otp-*`, `/api/send-email`, or `/api/delete-account`.
