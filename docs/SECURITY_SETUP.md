# Production Security & Environment Configuration — LOK

This checklist covers required database migrations and server-side secrets needed to run the full LOK security architecture in Supabase + Vercel.

---

## 1. Required SQL Migrations (Supabase)

Run every migration in chronological order. The welcome-email hardening migration depends on objects created by migrations 01, 02, and 03; do not run it ahead of them.

1. `supabase/migrations/20260101000001_lok_initial_schema.sql` — base vault schema, `user_profiles`, `vault_configs`, and `public.set_updated_at()`
2. `supabase/migrations/20260102000001_lok_recovery_sessions_and_mfa.sql` — adds `user_profiles.welcome_email_sent_at`, recovery-key columns, `user_sessions`, security-event hardening, and session/notification RPCs
3. `supabase/migrations/20260102000002_lok_otp_rate_limits_and_hardening.sql` — `otp_challenges`, `action_authorizations`, `api_rate_limits`, `email_dispatch_log`, and atomic OTP/rate-limit RPCs
4. `supabase/migrations/20260102000003_lok_atomic_recovery_and_session_enforcement.sql` — atomic recovery, server-only vault mutation RPCs, active-session enforcement, and vault write restrictions
5. `supabase/migrations/20260103000001_lok_security_monitoring_and_limits_hardening.sql` — creates `public.operational_security_events`, required by the welcome-email migration's event-type constraint update
6. `supabase/migrations/20260104000001_lok_welcome_email_delivery_hardening.sql` — creates `public.welcome_email_deliveries`, its timestamp trigger, backfill protection, and the `claim_welcome_email_delivery(uuid, integer, integer)` / `finalize_welcome_email_delivery(uuid, text, text, text, integer)` RPCs

The welcome-email migration requires: `user_profiles.welcome_email_sent_at` (migration 02-01), `vault_configs` and `set_updated_at()` (migration 01), and `operational_security_events` (migration 03-01). Apply 01-01 through 03-01 before 04-01. This is an ordering/documentation correction; do not reset the database or re-run migrations already recorded as applied.

---

## 2. Required Vercel Server Environment Variables

Set under **Vercel → Project Settings → Environment Variables** (never prefix these with `VITE_`):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Verifies users cleanly, deletes auth accounts in `/api/delete-account`, and calls `service_role` OTP/rate-limit RPCs |
| `LOK_OTP_HMAC_SECRET` | Random 32+ byte secret used exclusively for HMAC-SHA256 hashing of 6-digit OTPs and action authorization tokens |
| `GMAIL_SMTP_USER` | Official sender email (`lokvaultsafe@gmail.com`) |
| `GMAIL_SMTP_APP_PASSWORD` | 16-character Google App Password for Gmail SMTP relay |
| `LOK_EMAIL_INTERNAL_SECRET` | Constant-time shared secret for internal server-only triggers on `/api/send-email` |
| `LOK_ALLOWED_ORIGINS` | Optional comma-separated extra allowed origins beyond `https://lok-snowy.vercel.app` |

The existing production browser variable names remain supported and do not need to be renamed: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`. The Vite aliases `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_SITE_URL` are optional compatibility aliases, not required duplicates. Vite uses an explicit allowlist for these public values; arbitrary environment variables are not exposed to the client. A Supabase publishable/legacy anon key is intentionally public; protect all data with RLS. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_SMTP_APP_PASSWORD`, `LOK_OTP_HMAC_SECRET`, `LOK_EMAIL_INTERNAL_SECRET`, or other server-only credentials to the browser.

---

## 3. Verification Boundary Notice

- Automated repository tests verify cryptography, recovery wrapping, HIBP k-anonymity range isolation, RFC 4180 CSV / Bitwarden JSON parsing, SQL migration invariants, and `/api/*` security handlers via dependency injection.
- Live end-to-end delivery over Gmail SMTP (`lokvaultsafe@gmail.com`) and live Postgres RPC execution require deploying the migrations and secrets above to your live Supabase and Vercel environments.
