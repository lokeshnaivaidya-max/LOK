# LOK security hardening verification

Date: 2026-12-25. Scope: application source, production database security metadata
(read-only), CI configuration, dependency lockfile and local build verification.
This is a targeted engineering review, not an independent penetration test,
certification or guarantee against compromise.

## Changes and evidence

- Session and MFA verification: protected server endpoints require a valid Auth
  session and reject unexpected assurance results. Auth gateway management and
  refresh paths enforce session checks. Local and account-wide signout are
  distinguished and provider errors are surfaced. Regression tests use synthetic
  sessions and mocked provider responses.
- Account deletion: supported Auth admin deletion with verified cascade relationships,
  rather than a partial series of application-table deletes. No real account was deleted.
- Rate limits and request validation: stable server-side rate pseudonymization;
  stricter production origin and bearer checks; non-redirecting bounded upstream
  verification; strict handling of limiter results.
- Script trust boundary: third-party executable analytics is retired for every
  route on the vault origin, analytics consent is disabled, legacy analytics
  cookies are cleared, CSP and privacy copy updated. Essential auth and encrypted
  device recovery storage are not removed.
- Database migration history reconciled with previously applied live migrations.
  A separate staging-only follow-up SQL candidate is documented in
  `supabase/security/`. It is not applied or automatically deployed.
- CI: frozen dependency installation, type checks, regression suite, production
  build, dependency audit, CodeQL and Gitleaks; pinned external action refs,
  least-privilege job permissions, scheduled non-destructive public smoke check.
  Dependency tooling moved to development dependencies with reviewed lockfile
  changes; fresh installation and advisories must pass CI.
- Existing first-device notification and account-scoped browser dedup tests
  retained. SMTP delivery and authentic device enrollment require staging tests.

## Verification on local checkout

- Type checking: passed.
- Frontend production build/prerender: passed.
- Test suite: 133 of 134 passed. One Vercel packaging test could not execute
  because Bun is unavailable in the local executor (spawn bun ENOENT).
  It remains enabled in CI; this is not a green full test suite.
- Supplemental TypeScript emit and pure Node.js import of all eight API
  entrypoints: passed; this is not equivalent to Vercel packaging.
- Built HTML and JS: no matches in the limited scan for service-secret-shaped
  strings, JWT-shaped strings or the external analytics loader.
- No production account actions, SMTP sends, database mutations, or ciphertext
  access performed as part of the audit.

## Remaining launch gates

- Run clean frozen-lock dependency installation and all CI workflows, review all
  dependency and static-analysis results and configure required branch checks.
- Validate signup, OAuth and passkeys with two staging test accounts (including
  MFA, refresh, revoked sessions and cross-account isolation); verify actual
  first-device and known-browser notification behavior without sending to real users.
- Verify production platform settings separately: Auth session limits, redirect
  allowlist, passkey RP/origin, compromised-password protection if supported,
  secrets, Vercel environment separation and edge abuse protection.
- Stage and test the SQL candidate before promoting it. Existing privileged
  ownership-scoped database functions are not blindly revoked just to remove an
  advisor warning. Do not weaken deny-by-default internal tables.
- Design and test fresh server-verifiable authorization for destructive vault
  actions and recovery-configuration changes, beyond the existing local UI
  confirmation and account assurance requirements.
- Conduct an independent cryptographic and application-security review,
  including supply-chain exposure, browser threat model and recovery mechanisms.
  No cryptographic format change or data re-encryption was performed.

## Deployment and rollback

Review the patch and required checks in a branch. Do not automatically promote
staging SQL or deploy to the live password vault without a reviewed test result
and production approval. Verify the deployed service RPC and environment first.
Rollback the code commit or use the previous Vercel deployment if necessary,
without reverting already-applied production migrations or restoring outdated
vault data. Keep production database operation changes separate, with a reviewed
schema backup and reversible migration. Do not rotate keys blindly.
