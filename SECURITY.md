# Security Architecture & Threat Model — LOK

## Cryptographic Design

1. **Key Hierarchy**:
   - On vault initialization (`/onboarding`), the browser generates a random 256-bit AES-GCM **Vault Encryption Key (VEK)** and a random 128-bit per-user salt.
   - The user's **Vault Passphrase** derives a 256-bit **Key Encryption Key (KEK)** using `PBKDF2-HMAC-SHA256` at `600,000` iterations.
   - The VEK is wrapped (`AES-GCM` with a random 96-bit IV and AAD `lok:wrap:v1:<userId>:<configId>`) before storing `wrapped_vek`, `wrap_iv`, and `kdf_salt` in Supabase `vault_configs`.
   - When unlocked, the active session VEK is unwrapped into memory with `extractable: false`.

2. **Record Encryption & Authenticated Binding**:
   - Every credential item and custom collection is serialized and encrypted in the browser with `AES-256-GCM` and a fresh 96-bit random IV per write.
   - Ciphertext is bound to its owning record via AES-GCM Additional Authenticated Data (`lok:record:v1:<userId>:<recordType>:<recordId>`), preventing cross-user or cross-record ciphertext swapping.
   - Sensitive fields (account titles, usernames, emails, URLs, categories, tags, notes, passwords, API keys, card numbers) reside solely inside `ciphertext`.

3. **Row Level Security (RLS) & Sync Integrity**:
   - Every table in `supabase/migrations/20260101000001_lok_initial_schema.sql` enables RLS with `TO authenticated` policies checking `auth.uid() = user_id` (or `id`).
   - Database triggers block `user_id` ownership reassignment on updates.
   - `sync_vault_item` performs optimistic revision checks to prevent silent multi-device overwrites.

4. **Browser & Content Security**:
   - Strict `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy` headers are configured in `vercel.json`.
   - External URLs are validated to allow `http:` / `https:` schemes only.
   - Payment card CVV security codes are intentionally never stored.

## Explicit Security Limitations

- **JavaScript Memory Lifetime**: Web browsers do not provide guaranteed deterministic zeroization of JavaScript strings or heap memory. Locking or signing out clears all application references to the VEK and decrypted records immediately, and auto-lock timers lock inactive sessions, but OS/browser memory reclamation remains under browser engine control.
- **No Passphrase Recovery**: Because LOK never transmits the vault passphrase or stores recovery keys on the server, forgotten passphrases cannot be reset or recovered. Users are advised to export encrypted `.lok-backup.json` backups.
- **Clipboard Clearing**: Web applications can only attempt to overwrite the system clipboard while the browser tab holds focus (`navigator.clipboard.writeText('')`). Operating-system clipboard history utilities cannot be cleared by any web application.
- **Client Runtime Trust**: Like all web-based zero-knowledge applications, client-side encryption trusts the served JavaScript bundle and the user's browser environment (extensions, OS security).
- **Independent Audit Status**: This codebase has not undergone an independent third-party cryptographic security audit.
