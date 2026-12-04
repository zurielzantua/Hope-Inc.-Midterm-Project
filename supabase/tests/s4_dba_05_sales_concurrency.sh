#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:?Use an isolated disposable PostgreSQL database}"
: "${PGUSER:?Use an isolated disposable PostgreSQL database}"
: "${PGDATABASE:?Use an isolated disposable PostgreSQL database}"
[[ "${HOPE_NON_PRODUCTION:-}" == "YES" && "$PGDATABASE" == *_test ]] || {
  echo 'Refusing concurrency fixtures: set HOPE_NON_PRODUCTION=YES and use a database name ending in _test.' >&2
  exit 2
}
command -v psql >/dev/null
command -v python3 >/dev/null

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

create_fixture() {
  local suffix="$1"
  local customer="Q${suffix:0:4}" product="Q${suffix:0:5}" employee="E${suffix:0:4}" sale="TX${suffix}"
  psql -X -v ON_ERROR_STOP=1 -q \
    -v customer="$customer" -v product="$product" -v employee="$employee" -v sale="$sale" -f - <<'SQL'
INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'customer', 'DBA05 race fixture', 'Disposable test row', 'COD');
INSERT INTO public.product (prodcode, description, unit)
VALUES (:'product', 'DBA05 race fixture', 'ea');
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (DATE '2025-01-01', :'product', 10.00);
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate)
VALUES (:'employee', 'Test', 'Race', 'F', DATE '1990-01-01', DATE '2020-01-01');
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'sale', DATE '2025-01-20', :'customer', :'employee');
SQL
}

run_parent_first() {
  local child="$1" sale="$2" product="$3" suffix="$4"
  local parent_app="s4dba05-${child}-parent-${suffix}"
  local child_app="s4dba05-${child}-child-${suffix}"
  cat >"$temporary_dir/parent.sql" <<SQL
\\set ON_ERROR_STOP on
BEGIN;
UPDATE public.sales SET is_deleted = TRUE WHERE transno = '$sale';
SELECT pg_sleep(1.5);
COMMIT;
SQL
  PGAPPNAME="$parent_app" psql -X -v ON_ERROR_STOP=1 -q -f "$temporary_dir/parent.sql" \
    >"$temporary_dir/parent.log" 2>&1 &
  local parent_pid=$!
  active_pids+=("$parent_pid")
  wait_for_sleep "$parent_app" || { cat "$temporary_dir/parent.log" >&2; return 1; }

  PGAPPNAME="$child_app" psql -X -v ON_ERROR_STOP=1 -q \
    -v sale="$sale" -v product="$product" -v receipt="OR${suffix}" -f - \
    >"$temporary_dir/child.log" 2>&1 <<SQL &
$(if [[ "$child" == detail ]]; then printf "INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES (:'sale', :'product', 1.00);"; else printf "INSERT INTO public.payment (orno, paydate, amount, transno) VALUES (:'receipt', DATE '2025-01-21', 1.00, :'sale');"; fi)
SQL
  local child_pid=$!
  active_pids+=("$child_pid")
  wait_for_lock "$child_app" || { cat "$temporary_dir/child.log" >&2; return 1; }
  wait "$parent_pid"
  if wait "$child_pid"; then
    echo "$child write unexpectedly succeeded after its Sale was deactivated" >&2
    return 1
  fi
  grep -q 'active_parent_required' "$temporary_dir/child.log" || { cat "$temporary_dir/child.log" >&2; return 1; }
}

run_child_first() {
  local child="$1" sale="$2" product="$3" suffix="$4"
  local child_app="s4dba05-${child}-childfirst-${suffix}"
  local parent_app="s4dba05-${child}-parentwait-${suffix}"
  PGAPPNAME="$child_app" psql -X -v ON_ERROR_STOP=1 -q \
    -v sale="$sale" -v product="$product" -v receipt="OR${suffix}" -f - \
    >"$temporary_dir/childfirst.log" 2>&1 <<SQL &
BEGIN;
$(if [[ "$child" == detail ]]; then printf "INSERT INTO public.salesdetail (transno, prodcode, quantity) VALUES (:'sale', :'product', 1.00);"; else printf "INSERT INTO public.payment (orno, paydate, amount, transno) VALUES (:'receipt', DATE '2025-01-21', 1.00, :'sale');"; fi)
SELECT pg_sleep(1.5);
COMMIT;
SQL
  local child_pid=$!
  active_pids+=("$child_pid")
  wait_for_sleep "$child_app" || { cat "$temporary_dir/childfirst.log" >&2; return 1; }

  PGAPPNAME="$parent_app" psql -X -v ON_ERROR_STOP=1 -q -c \
    "UPDATE public.sales SET is_deleted = TRUE WHERE transno = '$sale'" \
    >"$temporary_dir/parentwait.log" 2>&1 &
  local parent_pid=$!
  active_pids+=("$parent_pid")
  wait_for_lock "$parent_app" || { cat "$temporary_dir/parentwait.log" >&2; return 1; }
  wait "$child_pid"
  if wait "$parent_pid"; then
    echo "Sale soft-delete unexpectedly succeeded after active $child committed" >&2
    return 1
  fi
  grep -q 'Cannot delete sales row: 1 active related record(s) still exist.' "$temporary_dir/parentwait.log" || {
    cat "$temporary_dir/parentwait.log" >&2
    return 1
  }
  [[ "$(psql -X -Atqc "SELECT is_deleted FROM public.sales WHERE transno = '$sale'")" == f ]]
}

for child in detail payment; do
  suffix="$(python3 -c 'import secrets; print(secrets.token_hex(3).upper())')"
  customer="Q${suffix:0:4}"; product="Q${suffix:0:5}"; sale="TX${suffix}"
  create_fixture "$suffix"
  run_parent_first "$child" "$sale" "$product" "$suffix"

  suffix="$(python3 -c 'import secrets; print(secrets.token_hex(3).upper())')"
  customer="Q${suffix:0:4}"; product="Q${suffix:0:5}"; sale="TX${suffix}"
  create_fixture "$suffix"
  run_child_first "$child" "$sale" "$product" "$suffix"
done

echo 'PASS: Sales cannot deactivate concurrently with an active Detail or Payment write.'
