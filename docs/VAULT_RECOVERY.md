# Personal Recovery Kit & Vault Passphrase Recovery — LOK

- **Website**: `https://lok-snowy.vercel.app`
- **Support**: `lokvaultsafe@gmail.com`

---

## 1. Zero-Knowledge Recovery Design

During onboarding (`src/components/vault/OnboardingPage.tsx`) or inside **Settings → Security**, LOK generates a 256-bit **Personal Recovery Key** (`LOK-XXXX-XXXX-...`, 52 Base32 characters) completely inside browser memory (`src/lib/crypto/recoveryKey.ts`):

1. A fresh 128-bit salt (`recovery_kdf_salt`) derives a Recovery Key Encryption Key via `HKDF-SHA256`.
2. An extractable reference to the Vault Encryption Key (VEK) is wrapped using `AES-256-GCM` with a random 96-bit IV (`recovery_wrap_iv`) and AAD (`lok:recovery-wrap:v<version>:<userId>:<configId>`).
3. Only the ciphertext (`recovery_wrapped_vek`), IV, salt, key version, and SHA-256 display fingerprint (`recovery_key_fingerprint`) sync to `vault_configs`.
4. The plaintext Personal Recovery Key is never transmitted to Supabase or logged anywhere; it is shown inside the offline `RecoveryKitModal` so you can copy, print, or save a printable recovery kit or recovery text file.

---

## 2. How Passphrase Recovery Works

When a user selects **Forgot your passphrase?** on the vault unlock screen (`/vault` or `/auth`) (`src/components/vault/VaultUnlockPage.tsx`):

1. User is already signed in with **Google OAuth** or **GitHub OAuth** (and completes TOTP MFA if enrolled).
2. **Email OTP Step (`/api/otp-request` & `/api/otp-verify`)**:
   - LOK emails a server-generated 6-digit code to the user's verified email address.
   - The server stores an HMAC-SHA256 digest (`otp_challenges`), enforces a 60-second resend cooldown, max 5 failed attempts, 5-minute TTL, and binds challenges to `session_binding_hash`.
   - **Important**: Email OTP verification alone can never decrypt or unlock the vault.
3. **Local Unwrap & Re-wrap**:
   - User either pastes/imports the offline Personal Recovery Key or uses a previously enrolled compatible WebAuthn PRF device passkey. Device recovery decrypts a locally encrypted copy of the recovery key; the original browser storage and compatible authenticator are required.
   - The browser derives the HKDF Recovery KEK locally, unwraps the existing VEK (`AES-256-GCM`), derives a new PBKDF2-SHA256 KEK from the user's new passphrase, and re-wraps the exact same VEK.
   - Because the underlying VEK stays intact, **all existing encrypted items, custom collections, and password history entries are preserved** without re-encryption.
4. **Finalize (`/api/recovery-complete`)**:
   - Consumes the single-use `action_authorizations` token, revokes other active sessions (`user_sessions`), logs `recovery_completed` + `passphrase_rotated`, and dispatches a branded security alert email.

---

## 3. When the Passphrase and All Recovery Methods Are Lost

- Email OTP codes cannot bypass missing key material.
- For legacy vaults without an enrolled Personal Recovery Key, or if the passphrase and all recovery methods are lost:
  - Confirm access to a previously exported `.lok-backup.json` file and its separate backup passphrase before considering a destructive reset. Restore only the contents present at export time, or
  - Use **Reset vault** (`VaultUnlockPage`) to start a fresh encrypted vault while keeping your OAuth login intact.


Device recovery is not a separate cloud passkey login or biometric-only vault unlock. It requires explicit enrollment while the recovery key is available. Deleting site data or rotating the recovery key can invalidate the local copy. Email OTP and MFA authorize recovery; neither supplies the vault decryption key.
