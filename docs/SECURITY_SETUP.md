# Production Security & Environment Configuration — LOK

This checklist covers required database migrations and server-side secrets needed to run the full LOK security architecture in Supabase + Vercel.

---

## 1. Required SQL Migrations (Supabase)

Run in chronological order (e.g. `supabase db push` or Supabase SQL Editor):

1. `supabase/migrations/20260101000001_lok_initial_schema.sql` — base vault schema & RLS
2. `supabase/migrations/20260102000001_lok_recovery_sessions_and_mfa.sql` — recovery key columns, `user_sessions`, `security_events` immutability, `user_satisfies_aal2()` RLS hardening, and session/notification RPCs
3. `supabase/migrations/20260102000002_lok_otp_rate_limits_and_hardening.sql` — `otp_challenges`, `action_authorizations`, `api_rate_limits`, `email_dispatch_log` (`service_role` isolated), and atomic OTP/rate-limit RPCs
4. `supabase/migrations/20260102000003_lok_atomic_recovery_and_session_enforcement.sql` — atomic server-enforced recovery (`complete_vault_recovery_atomic`), `service_role`-only vault mutation RPCs (`update_vault_config_server`, `reset_user_vault_atomic`), active-session DB enforcement (`user_session_is_active()`), `user_sessions` anti-tamper trigger, and direct `vault_configs` write restrictions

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

Only the Supabase URL and publishable key are intentionally public browser configuration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). A Supabase publishable/legacy anon key is not a secret; protect all data with RLS. Never expose `SUPABASE_SERVICE_ROLE_KEY`, SMTP credentials, HMAC secrets, or internal trigger secrets to the browser.

---

## 3. Verification Boundary Notice

- Automated repository tests verify cryptography, recovery wrapping, HIBP k-anonymity range isolation, RFC 4180 CSV / Bitwarden JSON parsing, SQL migration invariants, and `/api/*` security handlers via dependency injection.
- Live end-to-end delivery over Gmail SMTP (`lokvaultsafe@gmail.com`) and live Postgres RPC execution require deploying the migrations and secrets above to your live Supabase and Vercel environments.
