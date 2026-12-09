# Sprint 4 hosted deployment runbook

Steps to bring the hosted Supabase project and the Vercel deployment up to the merged code.
Run them once, after the last PR in the merge list is merged.

## 1. Back up

The Free plan has no managed backups. Export the hosted database first:

```sh
npx supabase db dump --linked -f backup-before-release.sql
```

## 2. Apply migrations

```sh
scripts/db-push.sh
```

The hosted project currently ends at `20261122134849`; 21 newer migrations apply in timestamp
order. Seed data (`supabase/seed.sql`) is for local and demo databases only.

## 3. Verify the database (read-only)

```sh
for f in supabase/checks/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break; done
```

Every check must pass. `sales_integrity.sql` prints a notice about three HopeDB sample payments
dated before their sale; that is expected and must not be "fixed".

## 4. Deploy

- Vercel builds `setup/initial-project-structure`.
- Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`,
  `HOPE_APP_URL`, `HOPE_FIRST_PASSWORD_SETUP_ENABLED` and `NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED`.
- Check them locally first with `node scripts/check-env.mjs` (S2-DEV-09).

## 5. Smoke test

- Signed out, open `<url>/api/auth/me` and `<url>/api/sales`; both must return 401.
  (`scripts/check-signed-out.mjs` runs the same check against a local build only.)
- Sign in as Superadmin, Admin and User; open an existing sale's details, record a payment,
  run a Top report with Print / Save as PDF, and open the Audit Log as Superadmin.
