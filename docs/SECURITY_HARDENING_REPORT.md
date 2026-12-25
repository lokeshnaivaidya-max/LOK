# LOK security hardening verification

Date: 2026-12-25. Scope: application source, production database security metadata
(read-only), CI configuration, dependency lockfile and local build verification.
This is a targeted engineering review, not an independent penetration test,
certification or guarantee against compromise.

## December 25 production promotion

- Core hardening commit `beaa832c` is deployed to production, with main CI,
  static security jobs and Vercel deployment successful.
- The next patch adds a separate single-use, email-verified authorization
  before vault reset, passphrase rotation and Personal Recovery Key changes.
  Tokens are scoped to account, purpose and session; no vault key is sent.
- Clean GitHub verification: 135/135 tests pass, type checks/build and both
  dependency audits pass; static scan jobs succeed and Vercel preview succeeds.
- Isolated Supabase run 51730562372 passed both baseline and candidate tests:
  real Auth sessions, two synthetic accounts' CRUD isolation, anonymous denial,
  service RPC grant checks, actual TOTP enrollment/verification, AAL1 denial
  when MFA is enrolled, AAL2 owner access, scoped token replay/wrong account/
  wrong session/wrong purpose rejection, revoked/deleted/missing/expired
  session rejection. No production user records or vault contents were read.
- Supabase production migration `20261225051850` is applied and verified.
  Its exact SQL is versioned; the previous session functions and grants are
  preserved as a manual emergency rollback in `supabase/security/`.
- The production auth screen and new security.txt were verified after the
  core deployment. OAuth/passkey login and actual SMTP email delivery have
  not been tested end-to-end using controlled provider accounts.
- Hosted Supabase branching requires a paid plan, so staging used an
  isolated ephemeral GitHub Actions stack; no paid upgrade was made.
  Platform dashboards requiring authentication and independent audit remain.

## Original audit changes and evidence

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
  route on the vault origin, legacy analytics cookies are cleared, and CSP
  remains unchanged. The subsequent opt-in public-page Measurement Protocol
  integration uses only first-party requests; see SEO_ANALYTICS.md. Essential auth and encrypted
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

## Original launch gates (see updated production promotion above)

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

## Original release plan and rollback guidance

Review the patch and required checks in a branch. Do not automatically promote
staging SQL or deploy to the live password vault without a reviewed test result
and production approval. Verify the deployed service RPC and environment first.
Rollback the code commit or use the previous Vercel deployment if necessary,
without reverting already-applied production migrations or restoring outdated
vault data. Keep production database operation changes separate, with a reviewed
schema backup and reversible migration. Do not rotate keys blindly.
