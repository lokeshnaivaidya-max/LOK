# Environment Compatibility & Welcome Email Migration Audit

Date: 2026-12-10
Branch: main

## Scope

Restore compatibility with the existing production public environment variable names without requiring renaming or duplicate Vercel variables; preserve an explicit browser-exposure allowlist and server-only secrets; audit the welcome-email delivery migration and document its prerequisites and execution order.

## Environment compatibility changes

- `src/lib/supabase/config.ts`: supports `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL` as the preferred names, retaining `VITE_*` aliases as fallback compatibility.
- `vite.config.ts`: keeps `envPrefix: []` and explicitly defines the intended public variables only. Arbitrary environment variables and server secrets are not exposed by a broad prefix.
- `api/_lib/securityServer.ts`: server-side URL/key lookup accepts the existing `NEXT_PUBLIC_*` values, with server-side and Vite aliases as fallbacks. Service-role and SMTP secrets remain server-only.
- `.env.example`: documents the existing public names as the primary configuration and marks Vite aliases as optional.
- Corrected a malformed trailing-slash regular expression in `src/lib/supabase/config.ts` that was reported by the Vercel build log.
- Updated `docs/SECURITY_SETUP.md` and `docs/SMTP_AND_EMAIL_SETUP.md` to remove the contradictory instruction that required Vite names and to document the supported production names.

No Vercel environment variables were changed.

## Welcome-email migration dependency audit

Reviewed `supabase/migrations/20260104000001_lok_welcome_email_delivery_hardening.sql`.

Required objects are established by earlier migrations:

1. `20260101000001_lok_initial_schema.sql`
   - `public.user_profiles`
   - `public.vault_configs`
   - `public.set_updated_at()`
2. `20260102000001_lok_recovery_sessions_and_mfa.sql`
   - `public.user_profiles.welcome_email_sent_at`
3. `20260103000001_lok_security_monitoring_and_limits_hardening.sql`
   - `public.operational_security_events`, including its original event-type check constraint.

The welcome-email migration then:
- Creates `public.welcome_email_deliveries` referencing `auth.users(id)`.
- Adds an index, enables RLS, revokes client-role access, and grants table access to `service_role`.
- Uses the earlier `public.set_updated_at()` trigger function.
- Backfills existing Auth users with `sent` or `skipped_existing` states to prevent retroactive welcome messages.
- Extends the operational event constraint with the two welcome-email event types.
- Defines `claim_welcome_email_delivery(uuid, integer, integer)` and `finalize_welcome_email_delivery(uuid, text, text, text, integer)`, revoking public/client execution and granting execution to `service_role`.

No missing table, column, or function dependency was identified in the reviewed migration chain. The documented order is:

1. `20260101000001_lok_initial_schema.sql`
2. `20260102000001_lok_recovery_sessions_and_mfa.sql`
3. `20260102000002_lok_otp_rate_limits_and_hardening.sql`
4. `20260102000003_lok_atomic_recovery_and_session_enforcement.sql`
5. `20260103000001_lok_security_monitoring_and_limits_hardening.sql`
6. `20260104000001_lok_welcome_email_delivery_hardening.sql`

Apply only migrations not already recorded as applied by the project's Supabase migration history. Do not reset the database or manually replay migrations against an already-migrated production database.

## Verification status and limitations

- Repository source and migration files were inspected through GitHub.
- Documentation updates and environment-compatibility fixes were pushed to `main`.
- GitHub Actions lookup for the latest documentation commit returned no workflow runs.
- A local `npm run lint`, `npm test`, and `npm run build` execution was not available in this repository session. Therefore those checks are **not verified** and this report does not claim they passed.
- No production SQL was executed.
- No production records were deleted or modified.
- No Vercel environment variables were changed.
- Live Gmail SMTP delivery, Supabase RPC execution, and live OAuth sign-in were not tested.

## Remaining release gate

Before treating the change as fully verified, run these commands from a clean checkout with the project's lockfile and installed dependencies:

```bash
npm ci
npm run lint
npm test
npm run build
```

Then review the Vercel deployment/build result and test Google/GitHub sign-in, welcome-email delivery, and Vault flows in a non-production or controlled test account. Apply any unapplied Supabase migrations in the order above through the project's normal migration process.

## Commit history

The environment/configuration and documentation changes were pushed as incremental commits, not rewritten into one historical commit. The latest documentation commits are:
- `19da292e6a0135519d52fab7a598581103f78311` — security setup and migration order documentation.
- `f4f50bd48bd1302b2e01436b4c29e4d8d3da31c6` — SMTP/environment setup documentation.

The regex correction is in `49c1335`.
