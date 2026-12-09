#!/usr/bin/env bash
# Two-session race checks for Employee, Department, and Job parents.
# Run only against a disposable database after all project migrations.

set -euo pipefail

: "${PGHOST:?Set PGHOST for an isolated disposable database}"
: "${PGUSER:?Set PGUSER for an isolated disposable database}"
: "${PGDATABASE:?Set PGDATABASE for an isolated disposable database}"
command -v psql >/dev/null || { echo 'psql is required' >&2; exit 1; }
command -v python3 >/dev/null || { echo 'python3 is required' >&2; exit 1; }

temporary_dir="$(mktemp -d)"
active_pids=()
cleanup() {
  for session_pid in "${active_pids[@]}"; do
    if [[ -n "$session_pid" ]] && kill -0 "$session_pid" 2>/dev/null; then
      kill "$session_pid" 2>/dev/null || true
      wait "$session_pid" 2>/dev/null || true
    fi
  done
  rm -rf "$temporary_dir"
}
trap cleanup EXIT

wait_for_lock() {
  local app_name="$1"
  for _ in $(seq 1 100); do
    local waiting
    waiting="$(psql -X -Atqc "SELECT count(*) FROM pg_stat_activity WHERE application_name = '${app_name}' AND wait_event_type = 'Lock'")"
    [[ "$waiting" -gt 0 ]] && return 0
    sleep 0.1
  done
  return 1
}

wait_for_sleep() {
  local app_name="$1"
  for _ in $(seq 1 100); do
    local sleeping
    sleeping="$(psql -X -Atqc "SELECT count(*) FROM pg_stat_activity WHERE application_name = '${app_name}' AND state = 'active' AND query LIKE '%pg_sleep(1.5)%'")"
    [[ "$sleeping" -gt 0 ]] && return 0
    sleep 0.1
  done
  return 1
}

run_parent_first() {
  local kind="$1" table="$2" key_column="$3" key_value="$4"
  local employee="$5" job="$6" department="$7" suffix="$8"
  local parent_app="s3dba04-${kind}-parent-${suffix}"
  local child_app="s3dba04-${kind}-child-${suffix}"

  cat >"$temporary_dir/${kind}-parent.sql" <<SQL
\\set ON_ERROR_STOP on
BEGIN;
UPDATE public.${table} SET is_deleted = true WHERE ${key_column} = '${key_value}';
SELECT pg_sleep(1.5);
COMMIT;
SQL

  PGAPPNAME="$parent_app" psql -X -v ON_ERROR_STOP=1 -q -f "$temporary_dir/${kind}-parent.sql" \
    >"$temporary_dir/${kind}-parent.log" 2>&1 &
  local parent_pid=$!
  active_pids+=("$parent_pid")
  if ! wait_for_sleep "$parent_app"; then
    cat "$temporary_dir/${kind}-parent.log" >&2 || true
    echo "${kind}: parent-first transaction did not acquire its lock" >&2
    exit 1
  fi

  PGAPPNAME="$child_app" psql -X -v ON_ERROR_STOP=1 -q \
    -v employee="$employee" -v job="$job" -v department="$department" \
    -v transdate='2090-01-01' -f - >"$temporary_dir/${kind}-child.log" 2>&1 <<'SQL' &
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
VALUES (:'employee', :'job', :'transdate', 55000, :'department');
SQL
  local child_pid=$!
  active_pids+=("$child_pid")
  if ! wait_for_lock "$child_app"; then
    cat "$temporary_dir/${kind}-child.log" >&2 || true
    echo "${kind}: child write did not wait for the locked parent" >&2
    exit 1
  fi

  wait "$parent_pid"
  if wait "$child_pid"; then
    echo "${kind}: child write succeeded after the parent was deactivated" >&2
    exit 1
  fi
  grep -q 'active_parent_required' "$temporary_dir/${kind}-child.log" || {
    cat "$temporary_dir/${kind}-child.log" >&2 || true
    echo "${kind}: child write failed for an unexpected reason" >&2
    exit 1
  }
  psql -X -v ON_ERROR_STOP=1 -q -c "UPDATE public.${table} SET is_deleted=false WHERE ${key_column}='${key_value}'"
}

run_child_first() {
  local kind="$1" table="$2" key_column="$3" key_value="$4"
  local employee="$5" job="$6" department="$7" suffix="$8"
  local child_app="s3dba04-${kind}-childfirst-${suffix}"
  local parent_app="s3dba04-${kind}-parentwait-${suffix}"

  cat >"$temporary_dir/${kind}-childfirst.sql" <<SQL
\\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
VALUES ('$employee', '$job', DATE '2090-01-02', 56000, '$department');
SELECT pg_sleep(1.5);
COMMIT;
SQL

  PGAPPNAME="$child_app" psql -X -v ON_ERROR_STOP=1 -q -f "$temporary_dir/${kind}-childfirst.sql" \
    >"$temporary_dir/${kind}-childfirst.log" 2>&1 &
  local child_pid=$!
  active_pids+=("$child_pid")
  if ! wait_for_sleep "$child_app"; then
    cat "$temporary_dir/${kind}-childfirst.log" >&2 || true
    echo "${kind}: child-first transaction did not acquire its parent locks" >&2
    exit 1
  fi

  set +e
  PGAPPNAME="$parent_app" psql -X -v ON_ERROR_STOP=1 -q \
    -c "UPDATE public.${table} SET is_deleted=true WHERE ${key_column}='${key_value}'" \
    >"$temporary_dir/${kind}-parentwait.log" 2>&1 &
  local parent_pid=$!
  active_pids+=("$parent_pid")
  set -e
  if ! wait_for_lock "$parent_app"; then
    cat "$temporary_dir/${kind}-parentwait.log" >&2 || true
    echo "${kind}: parent delete did not wait for the active child transaction" >&2
    exit 1
  fi

  wait "$child_pid"
  if wait "$parent_pid"; then
    echo "${kind}: parent soft-delete succeeded after an active child committed" >&2
    exit 1
  fi
  grep -q "Cannot delete ${kind} row: 1 active related record(s) still exist." \
    "$temporary_dir/${kind}-parentwait.log" || {
      cat "$temporary_dir/${kind}-parentwait.log" >&2 || true
      echo "${kind}: parent update failed for an unexpected reason" >&2
      exit 1
    }
  if [[ "$(psql -X -Atqc "SELECT is_deleted FROM public.${table} WHERE ${key_column}='${key_value}'")" != "f" ]]; then
    echo "${kind}: rejected soft-delete changed the parent status" >&2
    exit 1
  fi
}

run_case() {
  local kind="$1" table="$2" key_column="$3"
  local suffix employee department job
  suffix="$(python3 -c 'import secrets; print(secrets.token_hex(2).upper())')"
  employee="E${suffix}"
  department="D${suffix:0:2}"
  job="J${suffix:0:3}"

  psql -X -v ON_ERROR_STOP=1 -q -v employee="$employee" -v department="$department" -v job="$job" -f - <<'SQL'
INSERT INTO public.department (deptcode, deptname) VALUES (:'department', 'Concurrency fixture');
INSERT INTO public.job (jobcode, jobdesc) VALUES (:'job', 'Concurrency fixture');
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate)
VALUES (:'employee', 'Test', 'Concurrency', 'F', DATE '1990-01-01', DATE '2020-01-01');
SQL

  local key_value
  case "$kind" in
    department) key_value="$department" ;;
    job) key_value="$job" ;;
    employee) key_value="$employee" ;;
    *) echo "Unsupported parent kind: $kind" >&2; exit 1 ;;
  esac

  run_parent_first "$kind" "$table" "$key_column" "$key_value" "$employee" "$job" "$department" "$suffix"
  run_child_first "$kind" "$table" "$key_column" "$key_value" "$employee" "$job" "$department" "$suffix"
}

run_case department department deptcode
run_case job job jobcode
run_case employee employee empno

echo 'PASS: parent-first and child-first HR races preserve active-child integrity for Employee, Department, and Job.'
