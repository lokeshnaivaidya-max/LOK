#!/usr/bin/env bash
# Real age encryption/decryption against a fake Supabase CLI, never production.
set -euo pipefail
umask 077
for tool in age age-keygen sha256sum; do command -v "$tool" >/dev/null; done
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
fixture="$(mktemp -d)"
trap 'rm -rf -- "$fixture"' EXIT
mkdir -p "$fixture/repo/scripts" "$fixture/repo/supabase/.temp" "$fixture/bin" "$fixture/out"
cp "$root/scripts/owner-encrypted-backup.sh" "$fixture/repo/scripts/"
printf 'lkiypnwggdqxaxtabwem\n' > "$fixture/repo/supabase/.temp/project-ref"
# No network-capable Supabase binary on PATH before the deterministic mock.
cat > "$fixture/bin/supabase" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == --version ]]; then echo 2.81.3; exit 0; fi
[[ "$1 $2 $3" == 'db dump --linked' ]] || exit 10
printf 'synthetic-only-sql: %s\n' "$*"
if [[ "${LOK_TEST_DUMP_FAIL:-}" == true && "$*" == *--data-only* ]]; then exit 71; fi
MOCK
chmod 700 "$fixture/bin/supabase"
export PATH="$fixture/bin:$PATH"
age-keygen -o "$fixture/identity" 2>/dev/null
recipient="$(age-keygen -y "$fixture/identity")"
backup() {
  env -u CI -u GITHUB_ACTIONS bash "$fixture/repo/scripts/owner-encrypted-backup.sh" --confirm-project lkiypnwggdqxaxtabwem --recipient "$recipient" --output-dir "$fixture/out"
}
backup
shopt -s nullglob
dirs=("$fixture/out"/lok-db-backup-*)
[[ ${#dirs[@]} == 1 ]]
batch="${dirs[0]}"
(cd "$batch" && sha256sum --check SHA256SUMS)
for name in roles schema data migration-schema migration-data; do
  decoded="$(age --decrypt --identity "$fixture/identity" "$batch/$name.sql.age")"
  [[ "$decoded" == synthetic-only-sql:* ]]
  ! grep -aq 'synthetic-only-sql' "$batch/$name.sql.age"
done
[[ "$(age --decrypt --identity "$fixture/identity" "$batch/data.sql.age")" == *--data-only* ]]
[[ "$(age --decrypt --identity "$fixture/identity" "$batch/migration-data.sql.age")" == *supabase_migrations* ]]
if LOK_TEST_DUMP_FAIL=true backup; then echo 'Failed dump incorrectly published' >&2; exit 1; fi
dirs=("$fixture/out"/lok-db-backup-*)
partials=("$fixture/out"/.lok-backup-partial.*)
[[ ${#dirs[@]} == 1 && ${#partials[@]} == 0 ]]
printf 'wrong-project\n' > "$fixture/repo/supabase/.temp/project-ref"
if backup; then echo 'Wrong project backup incorrectly allowed' >&2; exit 1; fi
printf 'lkiypnwggdqxaxtabwem\n' > "$fixture/repo/supabase/.temp/project-ref"
if env -u CI -u GITHUB_ACTIONS bash "$fixture/repo/scripts/owner-encrypted-backup.sh" --confirm-project lkiypnwggdqxaxtabwem --recipient "$recipient" --output-dir "$fixture/repo"; then
  echo 'Repository destination incorrectly allowed' >&2; exit 1
fi
if CI=true GITHUB_ACTIONS=true bash "$fixture/repo/scripts/owner-encrypted-backup.sh" --confirm-project lkiypnwggdqxaxtabwem --recipient "$recipient" --output-dir "$fixture/out"; then
  echo 'Shared CI production backup incorrectly allowed' >&2; exit 1
fi
echo 'PASS encrypted export/decryption, integrity, failed-dump cleanup, project guard, repository guard, CI guard'
