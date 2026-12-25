# LOK threat model

## Assets and trust boundaries

- Browser: account credentials/session tokens, in-memory vault key and decrypted
  entries, passphrase and recovery key. Browser Web Crypto performs vault
  encryption/decryption. The encryption format is unchanged by this review.
- Supabase: account identity, encrypted records, wrapped keys, limited metadata
  and RLS-enforced authorization. Server-only RPCs enforce sensitive mutations.
- Vercel gateway: verifies sessions, enforces request allowlists and rate limits;
  privileged server credentials must never be embedded in client builds.
- Email provider: account notifications and short-lived authorization codes;
  never receives plaintext vault data or the vault encryption key.
- GitHub CI/deployment and npm supply chain: trusted to deliver executable
  front-end code; changes require review and reproducible dependency resolution.

## Principal threats and controls

| Threat | Control and validation |
| --- | --- |
| Cross-account reads and writes | RLS ownership, constrained grants, scoped RPCs; two-account staging tests required |
| Stolen or invalid session | Auth verification, session binding and revocation, conditional MFA; regression tests |
| Insecure privileged mutation | Server-only RPCs, fail-closed checks and non-destructive staging tests; fresh authorization for sensitive vault actions remains a launch gate |
| Credential/token leakage | No plaintext vault requests, no third-party analytics scripts, CSP, no-store, server-only secrets |
| Offline guessing of wrapped keys | Existing Web Crypto PBKDF2-SHA256 and AES-GCM, separate random recovery key; independent KDF/security review outstanding |
| Malicious dependency or build | Frozen lockfile, pinned external actions, dependency scanning, secret scanning, CodeQL, required checks |
| Email abuse and repeated alerts | Persistent throttles and device-scoped deduplication; SMTP staging acceptance outstanding |
| Device or browser compromise | Local vault locking and limited persistence; a hostile extension, compromised browser, OS or trusted release code is outside guaranteed protection |

The vault is not certified, and zero-knowledge encryption does not protect against
a malicious client runtime. Do not claim immunity to attacks. For reporting,
use the private contact listed in SECURITY.md.
