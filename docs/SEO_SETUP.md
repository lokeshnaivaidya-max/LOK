# SEO, AEO, GEO & Technical Search Optimization Guide — LOK

- **Brand**: `LOK` (`Lock. Organize. Keep.`)
- **Production URL**: `https://lok-snowy.vercel.app/`
- **Repository**: `https://github.com/lokeshnaivaidya-max/LOK`
- **Official Support Email**: `lokvaultsafe@gmail.com`

---

## 1. SEO Architecture

LOK uses a React + Vite SPA enhanced with **build-time static HTML prerendering** (`scripts/prerender-seo.ts`) for public pages while keeping all authenticated vault workflows strictly client-side.

- **Single Metadata Registry**: `src/lib/seo/seoMetadata.ts` defines every route's `<title>`, `<meta name="description">`, canonical URL, Open Graph tags, Twitter/X Card tags, robots policy, and Schema.org JSON-LD graph.
- **Build-Time Static HTML (`npm run build`)**: After `vite build`, `scripts/prerender-seo.ts` emits static HTML files into `dist/` containing route-specific `<head>` tags, JSON-LD structured data, and semantic HTML content inside `<div id="root">` so search and social crawlers receive meaningful markup before JavaScript executes.
- **Runtime Synchronization**: `src/components/seo/SeoHeadSync.tsx` keeps `<title>`, `<meta>`, `<link rel="canonical">`, and JSON-LD synchronized during SPA navigation and automatically forces `noindex, nofollow` on non-production preview hosts.
- **Crawlable Links**: Public navigation across the landing page, footer (`src/components/landing/EditorialFooter.tsx`), legal pages (`src/components/legal/LegalPages.tsx`), and Help Center (`src/components/help/HelpPage.tsx`) uses standard `<a href="...">` links with SPA click interception.

---

## 2. Public Indexable vs. Excluded Routes

### Public Indexable Routes (in `sitemap.xml`)

| Route | Purpose | Canonical URL |
| :--- | :--- | :--- |
| `/` | Homepage & live client-side AES-256-GCM demo | `https://lok-snowy.vercel.app/` |
| `/security` | Key hierarchy, PBKDF2-SHA256, AES-256-GCM, RLS | `https://lok-snowy.vercel.app/security` |
| `/help` | AEO/GEO Help Center & factual Q&A | `https://lok-snowy.vercel.app/help` |
| `/privacy` | Privacy Policy (ciphertext vs. operational metadata) | `https://lok-snowy.vercel.app/privacy` |
| `/terms` | Terms of Use | `https://lok-snowy.vercel.app/terms` |
| `/cookies` | Cookie Policy & browser storage table | `https://lok-snowy.vercel.app/cookies` |
| `/disclaimer` | Cryptographic & software boundaries | `https://lok-snowy.vercel.app/disclaimer` |
| `/acceptable-use` | Acceptable Use Policy | `https://lok-snowy.vercel.app/acceptable-use` |
| `/contact` | Support & vulnerability reporting | `https://lok-snowy.vercel.app/contact` |

### Excluded / Non-Indexable Routes (`noindex, nofollow`)

These routes are **never** included in `sitemap.xml`, carry `<meta name="robots" content="noindex, nofollow">` plus `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-store, max-age=0` in `vercel.json`, and never prerender user or vault data:

- `/auth` and `/auth/callback` (Google/GitHub PKCE OAuth)
- `/onboarding`
- `/vault` and `/vault/*`
- `/settings`
- `/403`, `/offline`, and unknown paths (`/404.html` served with genuine HTTP 404)
- `/api/*` (`Disallow: /api/` in `robots.txt`)
- Vercel preview deployments (`missing` host rule for `lok-snowy.vercel.app` emits `X-Robots-Tag: noindex, nofollow`, and preview builds emit `Disallow: /` in `robots.txt`)

---

## 3. Sitemap, Robots.txt & `llms.txt`

Generated automatically during `npm run build` into both `dist/` and `public/` via `src/lib/seo/seoGenerators.ts`:

- **XML Sitemap**: `https://lok-snowy.vercel.app/sitemap.xml` — generated from `PUBLIC_INDEXABLE_ROUTES` with per-route `<lastmod>` derived from `git log -1` of each route's source files.
- **Robots.txt**: `https://lok-snowy.vercel.app/robots.txt`
  - **Search & AI Search Crawlers Allowed**: `Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, `ChatGPT-User`, `DuckDuckBot`, `Applebot` (with `Disallow: /api/`).
  - **AI Model-Training Crawlers Opted Out**: `GPTBot`, `Google-Extended`, `CCBot`, `anthropic-ai`, `ClaudeBot`, `Bytespider`, `Meta-ExternalAgent` (`Disallow: /`).
  - Note: `/auth`, `/vault`, and `/settings` are intentionally not blocked in `robots.txt` for standard search crawlers so crawlers can inspect their `noindex, nofollow` directives; actual data protection relies on OAuth, Supabase RLS, and client-side AES-256-GCM encryption.
- **Experimental AI Index (`llms.txt`)**: `https://lok-snowy.vercel.app/llms.txt` — factual summary of LOK's product scope, encryption, OAuth providers, recovery limitations, and public documentation links.

---

## 4. Structured Data (JSON-LD)

`buildStructuredDataGraph()` emits validated Schema.org JSON-LD on public routes:

- `Organization` + `ContactPoint` (`lokvaultsafe@gmail.com`, GitHub `sameAs`, official `/brand/logo.png`)
- `WebSite` (`LOK — Lock. Organize. Keep.`)
- `WebApplication` on `/` and `/security` (`SecurityApplication`, `operatingSystem: "Web browser"`, `/brand/og-lok.png`, factual `featureList`)
- `WebPage` / `ContactPage` (`/contact`) / `FAQPage` (`/help`, matching visible Q&A content)
- `BreadcrumbList` on all public subpages

No unverified claims (company registrations, addresses, founders, pricing, ratings, reviews, audit certifications, or unreleased mobile apps) are included.

---

## 5. Google Search Console & Bing Webmaster Tools Setup

### Step 1: Obtain Verification Values
1. **Google Search Console**: Open [Google Search Console](https://search.google.com/search-console), click **Add property** → **URL prefix** (`https://lok-snowy.vercel.app/`), choose the **HTML tag** verification method, and copy only the token inside `content="..."`.
2. **Bing Webmaster Tools**: Open [Bing Webmaster Tools](https://www.bing.com/webmasters), add `https://lok-snowy.vercel.app/`, choose **HTML Meta Tag**, and copy only the `content="..."` value.

### Step 2: Configure in Vercel & Redeploy
In **Vercel Dashboard → Project Settings → Environment Variables** (Production):
- `VITE_GOOGLE_SITE_VERIFICATION` = `<your-google-token>`
- `VITE_BING_SITE_VERIFICATION` = `<your-bing-token>`

Trigger a new Production deployment so both build-time HTML and runtime `<SeoHeadSync>` include the verification meta tags.

### Step 3: Submit Sitemap & Request Indexing
1. In Google Search Console → **Sitemaps**, submit `https://lok-snowy.vercel.app/sitemap.xml`.
2. Use **URL Inspection** to test `/` , `/security`, `/help`, `/privacy`, `/terms`, and `/contact` and request indexing as needed.
3. In Bing Webmaster Tools → **Sitemaps**, submit `https://lok-snowy.vercel.app/sitemap.xml`.

---

## 6. Optional IndexNow Setup

1. Generate a random 32-character hex key:
   ```bash
   openssl rand -hex 16
   ```
2. Add these Production environment variables in **Vercel**:
   - `INDEXNOW_KEY` = `<your-generated-key>`
   - `INDEXNOW_ENDPOINT` = `https://api.indexnow.org/indexnow`
   - `LOK_INDEXNOW_TRIGGER_SECRET` = `<random-32-byte-secret>`
3. Redeploy so `scripts/prerender-seo.ts` generates `dist/<INDEXNOW_KEY>.txt` automatically.
4. Notify IndexNow only when genuine public pages change:
   - **CLI (changed routes since `HEAD~1`)**:
     ```bash
     INDEXNOW_KEY=<your-key> npm run seo:indexnow
     ```
   - **Serverless endpoint (`POST /api/indexnow`)**:
     Send `x-lok-internal-secret: <LOK_INDEXNOW_TRIGGER_SECRET>` with optional JSON `{ "urls": ["https://lok-snowy.vercel.app/help"] }`. Only canonical production public URLs in `PUBLIC_INDEXABLE_ROUTES` are accepted.

---

## 7. Performance & Core Web Vitals

- **Route-Level Code Splitting**: Secondary views (`VaultDashboard`, `AuthPage`, `LegalPageView`, `HelpPage`, etc.) are lazy-loaded via `React.lazy()` and grouped vendor chunks in `vite.config.ts` so `/` downloads minimal initial JavaScript.
- **Zero-CLS Official Assets**: `LokBrandLogo` sets explicit `width`, `height`, and `decoding="async"`, and fonts are self-hosted via `@fontsource/*`.
- **Caching**: `/assets/*` uses immutable 1-year caching; `/brand/*` uses 7-day caching with SWR; private/authenticated and `/api/*` routes send `Cache-Control: private, no-store, max-age=0`.

---

## 8. Custom Domain Migration & Ongoing Maintenance

If migrating from `https://lok-snowy.vercel.app` to a custom domain:
1. Update `PRODUCTION_ORIGIN` in `src/lib/seo/seoMetadata.ts`.
2. Update the production host condition in `vercel.json` (`missing` host rule for preview `X-Robots-Tag`) and `NEXT_PUBLIC_SITE_URL` in Vercel + Supabase OAuth Redirect URLs.
3. Re-run `npm run build` (regenerates prerendered HTML, `sitemap.xml`, `robots.txt`, and `llms.txt` automatically).
4. Whenever adding or removing a public page:
   - Update `AppRoute` / `normalizePath` in `src/hooks/useRouter.ts`
   - Register the route in `src/lib/seo/seoMetadata.ts` (`PUBLIC_INDEXABLE_ROUTES` + `ROUTE_SEO_MAP`) and `src/lib/seo/seoGenerators.ts`
   - Run `npm run test:node && npm run lint && npm run build` before pushing.
