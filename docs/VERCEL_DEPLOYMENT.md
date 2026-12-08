# Vercel Deployment Guide — LOK

## 1. Import Repository

1. Push this repository to GitHub (`https://github.com/lokeshnaivaidya-max/LPM.git`).
2. Log into [Vercel](https://vercel.com/) and click **Add New → Project**.
3. Import the GitHub repository.

## 2. Build Settings

`vercel.json` is pre-configured with SPA rewrites (including `/auth/callback`) and strict security headers:
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

## 3. Environment Variables

In Vercel **Project Settings → Environment Variables**, add:

| Variable | Description |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Your Supabase anon / publishable public key |
| `NEXT_PUBLIC_SITE_URL` | Your production Vercel URL (`https://your-app.vercel.app`) |

> Note: Never add a Supabase `service_role` secret key to Vercel client environment variables.

## 4. Deploy & Finalize OAuth

1. Click **Deploy**.
2. Copy the deployed production domain and ensure `https://<your-domain>/auth/callback` is listed in Supabase **Authentication → URL Configuration → Redirect URLs**.
