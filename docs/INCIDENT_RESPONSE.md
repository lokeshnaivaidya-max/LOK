# LOK Incident Response & Operational Monitoring Runbook

This runbook covers how the LOK maintainer responds to operational security anomalies while honoring LOK’s client-side zero-knowledge encryption boundary.

---

## 1. Zero-Knowledge Boundary During Any Incident

- Saved vault item fields (titles, usernames, URLs, passwords, API keys, notes, password history, custom logos), Vault Encryption Keys (VEKs), master passphrases, and Personal Recovery Keys are **never readable on LOK servers or in database logs**.
- Even under database or hosting inspection, attackers or operators cannot decrypt user secrets without a user’s personal passphrase or offline Personal Recovery Key.
- Always communicate honestly with affected users if metadata (email addresses, active session timestamps, or operational logs) is suspected of unauthorized exposure.

---

## 2. Signals & Telemetry Sources

1. **`public.operational_security_events` (service-role only):**
   - Tracks hashed IP and hashed user ID anomaly buckets (`rate_limit_exceeded`, `origin_rejected`, `auth_failed`, `otp_verification_failed`, `session_revoked`, `authorization_rejected`, `account_deleted`, `vault_recovery_completed`).
   - Cooldown-throttled (`1` row per route/event/bucket per 5 minutes) to resist alert flooding.
   - Contains **zero** OTP codes, bearer tokens, passphrases, or plain user PII.
2. **Vercel Firewall & Function Logs:**
   - Captures HTTP 401/403/429 surges, blocked dotfile/scanner traffic, and origin validation rejections.
3. **Supabase Auth & Postgres Audit Logs:**
   - Monitors unexpected OAuth provider logins, MFA unenrollment/failures, and rate-limit saturation.

---

## 3. Triage & Containment Playbook

### A. Sustained OTP / Account Recovery / Email Relay Spikes (`429` or `auth_failed` surge)
1. Inspect `operational_security_events` grouped by `route` and `ip_hash` over the last 1–24 hours.
2. Confirm persistent rate-limit buckets are rejecting bursts with HTTP `429` and `Retry-After`.
3. Enable temporary **Vercel Attack Challenge Mode** or tighten custom edge rate-limit rule in the Vercel Dashboard.
4. If SMTP credentials or internal secrets (`LOK_EMAIL_INTERNAL_SECRET`, `LOK_OTP_HMAC_SECRET`, `LOK_INDEXNOW_TRIGGER_SECRET`) are suspected exposed, rotate them immediately in Vercel Environment Variables and redeploy.

### B. Suspected Compromised Account Session
1. User action: Open **Settings → Active Sessions** and click **Sign out other devices** (updates `user_sessions.revoked_at`, causing immediate server `401 session_revoked` across all protected `/api/*` endpoints).
2. Operator action (verified request via `lokvaultsafe@gmail.com`): Revoke sessions in Supabase Auth Admin (`signOut(..., 'global')`) and advise user to rotate their Vault Passphrase, Personal Recovery Key, and upstream Google/GitHub password + 2FA.

### C. Periodic Retention Hygiene
- Invoke `select * from public.cleanup_expired_rate_limits_and_events();` under `service_role` on a scheduled maintenance cadence to prune expired `api_rate_limits` rows (> 2 days) and `operational_security_events` rows (> 30 days).
- Keep the GitHub repository **private** when proprietary confidentiality or tighter operational obscurity is desired (verify Vercel GitHub App access remains connected before toggling repository visibility).

---

## 4. Official Contact

Send verified security reports, incident escalations, or operational inquiries to **lokvaultsafe@gmail.com**.
