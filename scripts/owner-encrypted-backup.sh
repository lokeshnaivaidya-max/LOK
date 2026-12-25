#!/usr/bin/env bash
# Owner-operated Free-plan logical database backup. No remote restore or upload.
set -euo pipefail
umask 077

project='lkiypnwggdqxaxtabwem'
usage() {
  printf 'Usage: bash scripts/owner-encrypted-backup.sh --confirm-project %s --recipient age1... --output-dir /trusted/backup-directory\n' "$project"
}
die() { printf 'Backup refused: %s\n' "$1" >&2; exit 1; }
confirmed='' recipient='' output=''
while (( $# )); do
  case "$1" in
    --confirm-project) (( $# >= 2 )) || die 'missing project'; confirmed="$2"; shift 2 ;;
    --recipient) (( $# >= 2 )) || die 'missing public encryption recipient'; recipient="$2"; shift 2 ;;
    --output-dir) (( $# >= 2 )) || die 'missing backup directory'; output="$2"; shift 2 ;;
    --help|-h) usage; exit 0 ;;
    *) die 'unknown option' ;;
  esac
done
[[ "$confirmed" == "$project" ]] || die 'explicit L.O.K project confirmation is required'
[[ "$recipient" =~ ^age1[0-9a-z]+$ && "${#recipient}" -le 4096 ]] || die 'provide a native age PUBLIC recipient, never a private identity'
[[ -n "$output" && -d "$output" ]] || die 'choose an existing owner-controlled backup directory'
[[ -z "${CI:-}" && -z "${GITHUB_ACTIONS:-}" ]] || die 'production backups are not allowed on shared CI runners'

repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
dest="$(cd -- "$output" && pwd -P)"
case "$dest/" in
  "$repo/"*) die 'backup directory must be outside this Git repository' ;;
esac
[[ "$dest" != / ]] || die 'choose a dedicated backup directory'
cd -- "$repo"
[[ -f supabase/.temp/project-ref ]] || die 'link the local Supabase CLI to L.O.K first'
[[ "$(cat supabase/.temp/project-ref)" == "$project" ]] || die 'linked database is not L.O.K'
for cmd in supabase age sha256sum mktemp; do
  command -v "$cmd" >/dev/null 2>&1 || die "$cmd is required"
done

# Pin the supported CLI command behavior; the v3 migration replaces --linked.
cli_version="$(supabase --version 2>/dev/null)" || die 'could not read Supabase CLI version'
[[ "$cli_version" =~ ^2\.[0-9]+\.[0-9]+$ ]] || die 'use a Supabase CLI v2 release (the CI-tested version is 2.81.3)'
stage="$(mktemp -d "$dest/.lok-backup-partial.XXXXXXXX")"
cleanup() { [[ -z "${stage:-}" ]] || rm -rf -- "$stage"; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Pipe the logical dump directly into age. Never create plaintext SQL files.
# pipefail prevents a truncated or failed dump from being published as a backup.
dump() {
  local name="$1"; shift
  if ! supabase db dump --linked "$@" 2>/dev/null | age --encrypt --recipient "$recipient" --output "$stage/$name.sql.age"; then
    die "export/encryption failed for $name; no complete backup was published"
  fi
  [[ -s "$stage/$name.sql.age" ]] || die "empty encrypted output for $name"
}
dump roles --role-only
dump schema
dump data --data-only --use-copy -x storage.buckets_vectors -x storage.vector_indexes
dump migration-schema --schema supabase_migrations
dump migration-data --schema supabase_migrations --data-only --use-copy
(
  cd "$stage"
  sha256sum -- roles.sql.age schema.sql.age data.sql.age migration-schema.sql.age migration-data.sql.age > SHA256SUMS
  sha256sum --check SHA256SUMS >/dev/null
  printf 'project=%s\ncreated_utc=%s\nsupabase_cli=%s\nscope=logical_db_export\n' "$project" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$cli_version" > BACKUP_INFO
)
final="$dest/lok-db-backup-$(date -u +%Y%m%dT%H%M%SZ)-${stage##*.}"
[[ ! -e "$final" ]] || die 'backup name collision'
mv -- "$stage" "$final"
stage=''
printf 'Encrypted logical backup published: %s\n' "$final"
printf 'Verify decryption with your offline identity, then replicate to trusted off-site storage. Never restore into the live database for a test.\n'
