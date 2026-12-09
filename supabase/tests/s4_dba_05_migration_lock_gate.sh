#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:?Use an isolated disposable PostgreSQL database}"
: "${PGUSER:?Use an isolated disposable PostgreSQL database}"
: "${PGDATABASE:?Use an isolated disposable PostgreSQL database}"
[[ "${HOPE_NON_PRODUCTION:-}" == "YES" && "$PGDATABASE" == *_test ]] || {
  echo 'Refusing fixtures: set HOPE_NON_PRODUCTION=YES and use a database name ending in _test.' >&2
  exit 2
}

temporary_dir="$(mktemp -d)"
writer_pid=""
cleanup() {
  if [[ -n "$writer_pid" ]] && kill -0 "$writer_pid" 2>/dev/null; then
    kill "$writer_pid" 2>/dev/null || true
    wait "$writer_pid" 2>/dev/null || true
  fi
  rm -rf -- "$temporary_dir"
}
trap cleanup EXIT

suffix="$(psql -X -Atqc "SELECT upper(substr(md5(clock_timestamp()::text || random()::text), 1, 8))")"
customer="M${suffix:0:4}"
product="M${suffix:0:5}"
employee="M${suffix:0:4}"
sale="TX${suffix:0:6}"
writer_app="s4dba05-migration-gate-${suffix}"

psql -X -v ON_ERROR_STOP=1 -q \
  -v customer="$customer" -v product="$product" -v employee="$employee" -v sale="$sale" -f - <<'SQL'
INSERT INTO public.customer (custno, custname, address, payterm)
VALUES (:'customer', 'Lock Test', 'Disposable test row', 'COD');
INSERT INTO public.product (prodcode, description, unit)
VALUES (:'product', 'Migration lock fixture', 'ea');
INSERT INTO public.pricehist (effdate, prodcode, unitprice)
VALUES (DATE '2025-01-01', :'product', 10.00);
INSERT INTO public.employee (empno, lastname, firstname, gender, birthdate, hiredate)
VALUES (:'employee', 'Test', 'Lock', 'F', DATE '1990-01-01', DATE '2020-01-01');
INSERT INTO public.sales (transno, salesdate, custno, empno)
VALUES (:'sale', DATE '2025-01-20', :'customer', :'employee');
SQL

cat >"$temporary_dir/child.sql" <<SQL
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.salesdetail (transno, prodcode, quantity)
VALUES ('$sale', '$product', 1.00);
SELECT pg_sleep(1.5);
COMMIT;
SQL

cat >"$temporary_dir/migration-lock.sql" <<'SQL'
\set ON_ERROR_STOP on
\set VERBOSITY verbose
BEGIN;
LOCK TABLE public.salesdetail, public.payment, public.sales, public.pricehist,
           public.customer, public.product
    IN SHARE ROW EXCLUSIVE MODE NOWAIT;
ROLLBACK;
SQL

PGAPPNAME="$writer_app" psql -X -v ON_ERROR_STOP=1 -q -f "$temporary_dir/child.sql" \
  >"$temporary_dir/child.log" 2>&1 &
writer_pid=$!

observed_sleep=false
for _ in $(seq 1 100); do
  if psql -X -Atqc "SELECT 1 FROM pg_stat_activity WHERE application_name = '$writer_app' AND state = 'active' AND query LIKE '%pg_sleep(1.5)%'" | grep -q 1; then
    observed_sleep=true
    break
  fi
  sleep 0.1
done
[[ "$observed_sleep" == true ]] || { cat "$temporary_dir/child.log" >&2; exit 1; }

if psql -X -v ON_ERROR_STOP=1 -q -f "$temporary_dir/migration-lock.sql" \
    >"$temporary_dir/lock.log" 2>&1; then
  echo 'Migration lock unexpectedly succeeded while a Sale Detail write was active.' >&2
  exit 1
fi
grep -q '55P03' "$temporary_dir/lock.log" || { cat "$temporary_dir/lock.log" >&2; exit 1; }
wait "$writer_pid"
writer_pid=""

psql -X -v ON_ERROR_STOP=1 -q -f "$temporary_dir/migration-lock.sql"
echo 'PASS migration locks fail fast during an active child write and succeed after it drains.'
