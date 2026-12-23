# L.O.K security whitepaper
**Version 1.0 · 21 December 2026 · implementation review, not an independent audit**

This document describes the application source reviewed at commit [b56d2c18881d1daf2103fca9bb1a0df224929750](https://github.com/lokeshnaivaidya-max/LOK/tree/b56d2c18881d1daf2103fca9bb1a0df224929750). Deployment configuration, hosting integrity and operational controls have not been independently verified.

## 1. Security model

LOK separates account authentication from vault decryption. Google or GitHub sign-in authenticates the user's account via Supabase Auth (PKCE client flow). Authentication authorizes access to synced ciphertext; it does not supply a decryption key. The vault passphrase is separate from the OAuth password. Optional authenticator-app MFA adds an account-access control, not a cryptographic key.

The browser uses the Web Crypto API to generate, wrap and use vault keys. The server holds encrypted records, wrapped keys, algorithm/version information, salts, IVs and synchronization metadata. Account identity, timestamps, record identifiers, revisions, deletion status and session/security records are not guaranteed to be confidential from the service. Vault item payloads, including stored passwords, API keys, private notes, recovery codes, custom fields and password history, are encrypted before synchronization.

## 2. Cryptographic parameters

| Purpose | Implementation |
|---|---|
| Randomness | Browser Web Crypto random generation |
| Vault encryption key (VEK) | Random 256-bit AES-GCM key |
| Passphrase key derivation | PBKDF2-HMAC-SHA256; default 600,000 iterations, per-vault stored iteration count, fresh random 128-bit salt |
| Passphrase wrapping key (KEK) | 256-bit AES-GCM, non-extractable Web Crypto key |
| VEK wrap | AES-256-GCM, random 96-bit IV and authenticated associated data |
| Record encryption | AES-256-GCM, new random 96-bit IV per write; Web Crypto default 128-bit authentication tag |
| Recovery secret | 256 random bits, encoded as 52 Base32 characters in LOK grouped format |
| Recovery KEK | HKDF-SHA256, random 128-bit salt and account-bound context, deriving 256-bit AES-GCM key |
| Recovery wrapping | AES-256-GCM, random 96-bit IV and account/configuration/version-bound AAD |
| Recovery fingerprint | First six bytes of SHA-256 digest, displayed as a key identifier; not a recovery secret |
| Backup encryption | Separate backup passphrase, PBKDF2-HMAC-SHA256 (default 600,000 iterations), random 128-bit salt, AES-256-GCM with random 96-bit IV |

Web Crypto parameter reference: [AES-GCM parameters (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams).

Implementation: [vaultCrypto.ts](../src/lib/crypto/vaultCrypto.ts), [recoveryKey.ts](../src/lib/crypto/recoveryKey.ts).

## 3. Key lifecycle and record integrity

1. On initialization, the browser generates a random VEK and derives a KEK from the passphrase. Only the AES-GCM-wrapped VEK and parameters are synchronized.
2. When unlocking, the browser locally derives the KEK and unwraps the VEK as a non-extractable CryptoKey for session use. Incorrect passphrases and failed authenticated unwraps are rejected.
3. Each item or collection is serialized as JSON and encrypted with the VEK. Authenticated associated data binds ciphertext to the account, record type, record ID and encryption version. Failed authentication is rejected, rather than displaying unverified plaintext.
4. Changing the passphrase rewraps the same VEK with a fresh salt and IV; record ciphertext need not be re-encrypted. Temporary extractable VEK references are necessary for wrapping.
5. Lock and sign-out clear application references to decrypted records and keys. Inactivity locking and cross-tab locking are implemented, subject to the browser-runtime limitations below.

## 4. Recovery and backup

During onboarding the user receives a randomly generated Personal Recovery Key. It is used locally to create a second encrypted wrap of the VEK, independently from the passphrase wrap. The key itself is not sent to the server by the application; the downloadable printable Recovery Kit contains the key in readable form and must be stored privately outside the vault.

When recovering: sign in with the original account, satisfy enrolled MFA, choose Forgot your passphrase?, verify the account email OTP, retrieve the Personal Recovery Key locally using a previously enrolled compatible device passkey or an offline copy, and choose a new passphrase. OTP verifies authorization; it does not decrypt the VEK. The browser unwraps the existing VEK and rewraps it under the new passphrase. The server commits recovery using a single-use action authorization and an atomic database function, revokes other sessions and records a security event.

The OTP request handler sets a five-minute challenge TTL; the verification handler requests a ten-minute action authorization TTL. The OTP is six digits, stored as an HMAC-SHA256 digest and bound to the user, purpose and session; migrations implement a 60-second resend cooldown and five-attempt limit. Per-user, recipient and IP request limits also exist in the API handlers.

Optional **device recovery** uses WebAuthn's PRF extension with user verification required. Enrollment requires the actual recovery key while the vault is accessible and a successful authenticated PRF assertion. A fresh 32-byte random PRF input yields a 32-byte secret used as an AES-256-GCM key; the random recovery key is encrypted with a fresh 12-byte IV and authenticated account ID, vault ID and recovery-key fingerprint as associated data. The browser stores only the ciphertext, IV, PRF input, credential ID and binding metadata locally. This is not a server-side passkey login and does not replace OAuth, MFA, email OTP, or atomic recovery authorization. It requires a compatible authenticator and the original browser's storage; deleting site data, losing the device/passkey, or rotating the recovery key invalidates access to this local backup. An offline backup is recommended. This feature is not independently audited.

If the passphrase and every recovery method are lost, email or support cannot decrypt the existing vault. A previously exported encrypted backup and its separate backup passphrase may restore the contents present at export time. A vault reset is destructive, not recovery. Changing a passphrase or recovery key does not retroactively invalidate old copies of encrypted key wraps an adversary already holds.

Sources: [recovery guide](VAULT_RECOVERY.md), [OTP issue](../api/otp-request.ts), [OTP verification](../api/otp-verify.ts), [recovery completion](../api/recovery-complete.ts).

## 5. Authorization, privacy and transport

The repository contains Supabase migrations for row-level ownership checks, conditional AAL2 MFA enforcement, active session checks, restricted client writes and atomic recovery. The vault configuration mutation endpoints use server-side authorization rather than allowing unrestricted client writes. The client sends encrypted payloads to storage; OAuth identity and session data are handled separately. Server-side rate limits and security event logging provide additional controls but are not substitutes for encryption.

Vercel configuration includes CSP, HSTS, frame denial, content type and referrer headers. Optional exposed-password checking uses a SHA-1 prefix range query rather than submitting the full password. Imports and password generation run on the client. The repository configuration is not evidence by itself that production database migrations, headers or all environment settings are deployed correctly.

Sources: [Supabase migrations](../supabase/migrations), [vault sync](../src/lib/supabase/vaultSync.ts), [auth client](../src/lib/supabase/client.ts), [Vercel config](../vercel.json).

## 6. Threat model and limitations

- An attacker who obtains only encrypted records and key wraps still needs relevant key material; a weak passphrase may be guessed offline. Use a strong, unique passphrase.
- A compromised unlocked device, malicious browser extension, malicious served JavaScript, supply-chain compromise or successful phishing may obtain plaintext or keys. Web encryption does not eliminate the need to trust the served code and platform.
- Non-extractable CryptoKey objects do not prevent malicious scripts with access to the runtime from invoking allowed cryptographic operations. Browser/OS memory reclamation is not guaranteed deterministic zeroization.
- Account compromise may permit ciphertext/metadata access or destructive account actions where other protections are not effective; it does not automatically provide the passphrase. Security controls do not guarantee availability or protection against every attack.
- Recovery kits, clipboard contents and downloaded backups are outside the application's normal encrypted storage. Keep them private; clipboard clearing is best effort.
- Previous exports and encrypted copies may persist independently of current account and recovery-key settings.
- LOK has **not undergone an independent third-party cryptographic security audit**. This whitepaper is an implementation description, not a certification, penetration test, guarantee or claim that the system cannot be compromised.

## 7. Review and reporting

The [public source repository](https://github.com/lokeshnaivaidya-max/LOK) is available for review. Its [LICENSE](../LICENSE) is a proposed proprietary all-rights-reserved notice, not an open-source license; third-party components retain their respective licenses in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). See [SECURITY.md](../SECURITY.md) for security architecture and responsible reporting. Contact lokvaultsafe@gmail.com privately with a description of a potential vulnerability; never send actual vault secrets, passphrases, OTPs or recovery keys.
