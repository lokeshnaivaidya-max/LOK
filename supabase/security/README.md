# Security migration staging and rollback record

On 2026-12-25 the session gate and fresh vault authorization candidates passed
isolated Supabase Auth/RLS integration tests and were promoted in production
migration `20261225051850_strict_session_gate_and_fresh_vault_authorization.sql`.
The candidate files below are retained for review history, not automatic replay.
CI now tests the **versioned migration** locally. The production migration was
verified by inspecting function security/grants and the OTP purpose constraints.

`session_gate_rollback.sql` captures the exact six pre-release function
definitions and grants. Emergency manual use only with an explicit decision:
it restores the previous, weaker session checks. Normally revert the app
deployment first, leaving the safely expanded OTP purpose constraints intact.

---

## Original staging plan (historical)

The SQL file in this directory is intentionally **not** an automatic migration.
The live production project already has the service-only active-session function
from the reconciled migration history. This follow-up tightens the request JWT
session requirement and Auth session expiry, and changes pure wrapper RPCs to
security invoker. Existing RPC signatures and caller grants are preserved.

Before promoting, apply to a disposable staging project restored from schema
only. Do not copy real vault contents. Test with two fresh test accounts:

- Valid AAL1 session for an account without enrolled MFA; AAL1 blocked from
  protected tables when MFA is enrolled; AAL2 allowed for its own rows.
- Missing, wrong-user, expired, revoked and deleted session IDs are rejected.
- Anonymous and authenticated callers cannot execute the service-only RPC.
- Account bootstrap, local sign-out, MFA challenge/verify, passkey registration
  and recovery remain functional. Cross-account reads/writes return no data
  or authorization errors.
- Confirm advisors and all RPC grants after migration. Do not re-grant broad
  table access merely to remove deny-by-default advisory messages.

Use the Supabase CLI to generate a migration filename (`supabase migration new
strict_session_gate`) and stage the reviewed SQL, then verify staging health.
Before production promotion, back up the schema and review exact function
definitions and grants as a rollback plan. The production promotion is recorded above.

## Fresh authorization candidate

The companion SQL widens only the two existing purpose constraints to allow
separate vault reset and passphrase rotation OTP scopes. The app patch consumes
a single-use token bound to the user, purpose and signed-in session before any
vault reset or key/configuration change. Recovery-key changes use their existing
scope. The isolated CI job first runs against the existing schema, then applies
both candidates to its disposable local database and verifies OTP replay, scope
and user/session binding. The tested purpose constraint change was promoted before the dependent application code.
