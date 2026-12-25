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

## Free-plan owner-run encrypted exports

On a trusted owner-controlled Windows (WSL), Linux, or macOS machine, install
the Supabase CLI v2 (CI uses 2.81.3), Docker, age and the usual Unix
utilities. Do not use a shared GitHub-hosted runner for production backup.

1. Generate an age identity on your trusted offline device using
   `age-keygen -o /path/on/encrypted/offline/media/lok-backup.agekey`. Keep the
   identity private and separately secured. Export only the public recipient
   with `age-keygen -y /path/on/encrypted/offline/media/lok-backup.agekey`.
2. In a local checkout of L.O.K, initialize Supabase locally if needed, log in,
   and link the CLI to project `lkiypnwggdqxaxtabwem`. Enter credentials using
   the CLI's secure local authentication flow, not Git, email or chat.
3. Select a dedicated existing backup directory outside the repository. Run:

   ```bash
   bash scripts/owner-encrypted-backup.sh \
     --confirm-project lkiypnwggdqxaxtabwem \
     --recipient YOUR_AGE_PUBLIC_RECIPIENT \
     --output-dir /path/to/owner-controlled/backup-directory
   ```

The command streams the Supabase logical export (roles, schema, data and
migration history) directly into age; no unencrypted SQL file is written by the
script. It rejects the wrong linked project, Git repository destinations and
shared CI, and publishes the complete batch only if every dump and encryption
operation succeeds. Restore separate Auth/storage customizations from the
reviewed migrations; managed schema objects, external settings, storage objects
and secrets require separate handling. Do not overwrite the live database to
rehearse recovery.

Run the command on a daily owner-controlled schedule (for example a local
scheduled task on a trusted device that is online at that time). Confirm each
job exits successfully, check `sha256sum --check SHA256SUMS` inside its backup
directory, and periodically verify authenticated decryption with the protected
offline identity and restore to an authorized disposable instance. Copy only
the encrypted batch to the chosen trusted off-site storage. Keep at least one
separate copy and monitor the most recent successful backup. The role/schema
and migration dumps are separate operations, so avoid schema changes during
backup; a successful dump is not proof of a successful full restore.

The synthetic test uses real age encryption and decryption against a fake
Supabase CLI, including failed-dump cleanup and production guards. No database
credentials or production records are used by CI. The owner must run the
initial backup and configure their own schedule and storage; adding this
script alone does not enable production backups.
