# Security Architecture & Threat Model — LOK

See the [technical security whitepaper](docs/SECURITY_WHITEPAPER.md) for concrete parameters, recovery behavior, source availability and limitations.

## Cryptographic Design

1. **Key Hierarchy**:
   - On vault initialization (`/onboarding`), the browser generates a random 256-bit AES-GCM **Vault Encryption Key (VEK)** and a random 128-bit per-user salt.
   - The user's **Vault Passphrase** derives a 256-bit **Key Encryption Key (KEK)** using `PBKDF2-HMAC-SHA256` at `600,000` iterations.
   - The VEK is wrapped (`AES-GCM` with a random 96-bit IV and AAD `lok:wrap:v1:<userId>:<configId>`) before storing `wrapped_vek`, `wrap_iv`, and `kdf_salt` in Supabase `vault_configs`.
   - Optionally (enrolled by default during onboarding and manageable in Settings), a random 256-bit **Personal Recovery Key** (`LOK-XXXX-...`) derives an independent wrapping key via `HKDF-SHA256` (`lok:recovery-wrap:v<ver>:<userId>:<configId>`) to wrap an extractable copy of the VEK locally. Neither the raw recovery key nor the unwrapped VEK ever leave the browser.
   - When unlocked, the active session VEK is unwrapped into memory with `extractable: false`.

2. **Record Encryption, Password History & Authenticated Binding**:
   - Every credential item (including encrypted `passwordHistory`) and custom collection is serialized and encrypted in the browser with `AES-256-GCM` and a fresh 96-bit random IV per write.
   - Ciphertext is bound to its owning record via AES-GCM Additional Authenticated Data (`lok:record:v1:<userId>:<recordType>:<recordId>`), preventing cross-user or cross-record ciphertext swapping.
   - Sensitive fields (account titles, usernames, emails, URLs, categories, tags, notes, passwords, password history, API keys, card numbers) reside solely inside `ciphertext`.

3. **AAL2 TOTP MFA, Active-Session RLS & Atomic Recovery Isolation**:
   - Database migrations (`20260101000001` through `20260102000003`) enforce Row Level Security across all user tables checking `auth.uid() = user_id`, `user_satisfies_aal2()`, and `user_session_is_active()` (blocking revoked sessions directly at database & API layers).
   - `vault_configs` updates/deletes are revoked from browser `anon`/`authenticated` roles; passphrase rotations, recovery key rotations/revocations, atomic vault recovery (`complete_vault_recovery_atomic`), and vault resets execute solely through verified `/api/recovery-complete` and `/api/vault-config` server handlers backed by `service_role` PostgreSQL transactions.
   - `user_sessions` blocks client self-unrevocation, deletion, or `session_key_hash` spoofing via RLS and `guard_user_session_update()` triggers.
   - Custom 6-digit OTP challenges (`otp_challenges`), short-lived action authorizations (`action_authorizations`), rate limits (`api_rate_limits`), and email dedup logs (`email_dispatch_log`) isolate access strictly to `service_role` with `revoke all from anon, authenticated`.
   - OTP codes are stored as HMAC-SHA256 digests (`LOK_OTP_HMAC_SECRET`), bound to `user_id`, `purpose`, and `session_binding_hash`, with a 60-second resend cooldown, max 5 failed attempts, and atomic single-use `FOR UPDATE` row consumption.
   - `sync_vault_item` performs optimistic revision checks with `set search_path = public, auth`, `user_session_is_active()`, and AAL2 verification.

4. **Browser Boundaries & Privacy-Preserving Checks**:
   - Strict `Content-Security-Policy` (allowing only `'self'`, configured Supabase endpoint, and `https://api.pwnedpasswords.com`), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy` headers are configured in `vercel.json`.
   - Local QR SVG rendering for TOTP enrollment uses `qrcode` offline in memory — `otpauth://` URIs are never sent to external QR services.
   - Compromised password scans send only the 5-character uppercase SHA-1 hex prefix to `https://api.pwnedpasswords.com/range/` with `Add-Padding: true`.
   - Cross-tab `BroadcastChannel` (`lok-vault-security-sync`) propagates lock and sign-out events immediately across open tabs.
   - Payment card CVV security codes are intentionally never stored.

## Explicit Security Limitations

- **JavaScript Memory Lifetime**: Web browsers do not provide guaranteed deterministic zeroization of JavaScript strings or heap memory. Locking or signing out clears all application references to the VEK and decrypted records immediately, and auto-lock timers lock inactive sessions, but OS/browser memory reclamation remains under browser engine control.
- **Unrecoverable Passphrase + Recovery Key Loss**: Email verification codes (OTPs) alone never decrypt vault ciphertext. If a user loses both their vault passphrase and their offline Personal Recovery Key without an exported encrypted `.lok-backup.json` archive, stored vault records cannot be decrypted.
- **Clipboard Clearing & Browser Session Revocation**: Web applications can only attempt to overwrite the clipboard while focused, and JWT access tokens remain valid until natural Supabase JWT expiration (checked on focus/API calls via `user_sessions`).
- **Client Runtime Trust & Independent Audit Status**: Like all web-based client-side encryption apps, LOK trusts the served bundle and browser runtime. This codebase has not undergone an independent third-party cryptographic security audit.
