#!/usr/bin/env bash
set -euo pipefail

: "${HOPE_BACKUP_NON_PRODUCTION:?Set to YES only for approved non-production data}"
: "${HOPE_BACKUP_SOURCE_DB:?Set a non-production source database name ending in _test}"
: "${HOPE_RESTORE_DB:?Set a new target name beginning hope_restore_test_}"

[[ "$HOPE_BACKUP_NON_PRODUCTION" == "YES" ]] || { echo 'Refusing backup: non-production confirmation is required.' >&2; exit 2; }
[[ "$HOPE_BACKUP_SOURCE_DB" =~ ^[A-Za-z0-9_]+_test$ ]] || { echo 'Refusing backup: source database name must end in _test.' >&2; exit 2; }
[[ "$HOPE_RESTORE_DB" =~ ^hope_restore_test_[A-Za-z0-9_]+$ ]] || { echo 'Refusing restore: target name must begin hope_restore_test_.' >&2; exit 2; }
[[ "$HOPE_BACKUP_SOURCE_DB" != "$HOPE_RESTORE_DB" ]] || { echo 'Source and restore databases must differ.' >&2; exit 2; }

for command in createdb pg_dump pg_restore psql sha256sum; do
  command -v "$command" >/dev/null || { echo "$command is required." >&2; exit 1; }
done

existing_target="$(psql -X --dbname=postgres -v ON_ERROR_STOP=1 -Atqc \
  "SELECT 1 FROM pg_database WHERE datname = '$HOPE_RESTORE_DB'")"
[[ -z "$existing_target" ]] || { echo "Refusing to overwrite existing database: $HOPE_RESTORE_DB" >&2; exit 2; }

umask 077
backup_dir="$(mktemp -d "${TMPDIR:-/tmp}/hope-db-restore.XXXXXXXX")"
chmod 700 "$backup_dir"
archive="$backup_dir/hope.dump"

pg_dump --format=custom --no-owner --file="$archive" --dbname="$HOPE_BACKUP_SOURCE_DB"
pg_restore --list "$archive" >/dev/null
createdb --maintenance-db=postgres --template=template0 "$HOPE_RESTORE_DB"
pg_restore --exit-on-error --no-owner --dbname="$HOPE_RESTORE_DB" "$archive"

for table in employee department job jobhistory customer product pricehist sales salesdetail payment audit_log; do
  source_count="$(psql -X --dbname="$HOPE_BACKUP_SOURCE_DB" -v ON_ERROR_STOP=1 -Atqc "SELECT count(*) FROM public.$table")"
  restored_count="$(psql -X --dbname="$HOPE_RESTORE_DB" -v ON_ERROR_STOP=1 -Atqc "SELECT count(*) FROM public.$table")"
  [[ "$source_count" == "$restored_count" ]] || {
    echo "Restore count mismatch for $table: source=$source_count restored=$restored_count" >&2
    exit 1
  }
  printf '%s rows: %s\n' "$table" "$restored_count"
done

echo "Backup archive: $archive"
sha256sum "$archive"
echo "Restore database: $HOPE_RESTORE_DB"
echo 'PASS: custom-format backup restored; core table counts match.'
