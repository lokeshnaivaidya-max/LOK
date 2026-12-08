# Two-Factor Authentication (TOTP MFA) Setup — LOK

LOK supports standards-compliant **Time-based One-Time Password (TOTP)** two-factor authentication using Supabase Auth MFA (`AAL2`) enforced at both the application routing layer and PostgreSQL Row Level Security.

---

## 1. Enrollment Flow (Local Offline QR Generation)

1. Open **Settings → Security → Two-factor authentication (TOTP)**.
2. Click **Add authenticator app** (custom device label supported).
3. LOK calls `supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName })` and receives the `otpauth://` URI.
4. `QRCode.toString(uri, { type: 'svg' })` (`qrcode`) renders the QR code **100% locally in browser memory** as an inline SVG data URI. The `otpauth://` secret is never transmitted to third-party QR image APIs.
5. Scan with Google Authenticator, 1Password, Authy, Ente Auth, or Bitwarden Authenticator, then verify a 6-digit code (`challenge` + `verify`).
6. LOK logs `mfa_enabled` and sends a security notification email if enabled.

---

## 2. Database & API AAL2 Enforcement

When at least one verified TOTP factor is enrolled (`public.user_has_verified_mfa()`):
- **Client Gate (`src/App.tsx`)**: Blocks access to `/auth` unlock, `/onboarding`, `/vault`, and `/settings` behind `MfaChallengePage` until `currentLevel === 'aal2'`.
- **PostgreSQL RLS (`20260102000001_lok_recovery_sessions_and_mfa.sql`)**: Requires `public.user_satisfies_aal2()` on `vault_configs`, `vault_items`, `vault_collections`, `user_preferences`, `security_events`, `user_sessions`, and `sync_vault_item`.
- **Server Endpoints (`/api/*`)**: Sensitive operations (`otp-request`, `recovery-complete`, `delete-account`, and `security_alert` emails) reject `aal1` JWTs whenever verified TOTP factors exist (`checkUserHasVerifiedMfa` in `api/_lib/securityServer.ts`).

---

## 3. Backup Device Recommendation & Factor Removal

- LOK intentionally avoids static plaintext backup codes stored in database columns; instead, users can enroll a **second backup authenticator app or device** under Settings → Security.
- Removing an enrolled factor requires live verification of a 6-digit code from that factor prior to `unenroll`.
