# L.O.K backup and recovery operations

## What is tested in CI

The required `isolated-auth-rls` job starts a disposable Supabase stack and
replays the application schema. The backup drill refuses non-CI, non-loopback,
non-empty databases. It creates two synthetic identities and encrypts an item
and a collection using the actual application cryptography, including a
Personal Recovery Key wrap. It creates a PostgreSQL custom-format logical
archive of five critical tables (Auth users and identities, vault configurations,
items and collections), verifies that raw fixture secrets are absent, deletes
the generated accounts, and restores the archive in foreign-key order.

Fresh Auth sign-ins must work with their original account IDs. Passphrase
unlock, recovery-key recovery, original ciphertext, decrypted item and
collection, cross-owner access rejection, and anonymous access rejection are
asserted. Temporary sessions, OTPs and action authorizations are intentionally
not restored. The archive is never logged, uploaded, or retained. Every run
destroys the local stack.

This is a **synthetic, scoped logical data recovery drill against a recreated
schema**, not a full production disaster-recovery exercise or independent audit.
It does not validate the hosted backup schedule, downtime, all application
metadata, provider configuration, passkeys/MFA factor restoration or storage
object restoration.

## Production backup policy

The [Supabase backup documentation](https://supabase.com/docs/guides/platform/backups)
recommends regular off-site logical dumps for Free-plan projects. Managed daily
backups and point-in-time recovery depend on the subscribed plan. Verify the
actual project plan and backup availability in Database > Backups.

Before relying on L.O.K for irreplaceable data:

- Establish an owner-approved backup schedule, recovery point and recovery
  time objectives, encrypted off-site storage, access controls, retention and
  monitoring. Do not place database exports, database passwords or encryption
  keys in GitHub artifacts, repositories, email, or application logs.
- Back up the required database roles, schema and data following the current
  [Supabase restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
  Confirm Auth identity and MFA/passkey recovery requirements separately.
  Vault encryption does not make complete database exports publicly shareable:
  exports contain account identifiers, password hashes and wrapped keys.
- Back up any separately stored files, secrets and external provider settings
  under appropriate controls; PostgreSQL dumps do not contain storage objects
  or all external configuration.
- Restore into an authorized isolated project first, verify schema and grants,
  account identity, vault decryption with a synthetic account, and integrity
  and row counts. Revoke stale sessions and temporary authorizations before
  reopening access; reconcile security state carefully. Never overwrite live
  records merely to test recovery.
- Record the exercise date, restore scope, outcome, measured recovery time,
  last recoverable point, and remaining gaps. Only after a successful staged
  rehearsal and owner approval should an actual production restore be planned.

Users can also export their own encrypted vault backup and store their
Personal Recovery Kit offline. Neither protects against every infrastructure
failure, and no operator should request a user's vault passphrase or raw
recovery key.
