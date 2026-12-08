# Hope Inc. Midterm Project

This repository contains the HOPE Inc. ERP web application, built with Next.js App Router, React, Tailwind CSS, TypeScript, and Supabase.

The application covers all six modules from the HOPE ERP guide (§1.1): Customers, Products, Human Resources, Sales, Reports and User Management. Supabase Auth manages identities and sessions. Server-side authorization and database Row Level Security (RLS) protect access.

## Project Overview

Hope Inc. is a modern web application designed to manage users and access levels in a clean, responsive, and secure environment. The project focuses on:

- Role-based authentication and authorization
- Modern UI built with Tailwind CSS
- Secure data handling using Supabase
- Scalable structure using Next.js App Router

## Core Tech Stack

- Next.js
- React
- Tailwind CSS
- Supabase Auth
- Supabase Database
- TypeScript

## User Roles

The application is designed around the following roles:

- superadmin
- admin
- user

Public registrations always receive the `user` role and `pending` approval state. Users cannot choose Admin or Superadmin during registration; a Superadmin approves accounts and may designate approved Users as Admins.

## Security Requirements

The following security standards should be followed throughout the project:

- Enable Row Level Security (RLS) on all Supabase tables.
- Enforce account-state, role, and action-right checks on the server as well as in RLS policies.
- Validate all user inputs before writing to the database.
- Keep secrets and environment variables out of version control.

## Project Goals

- Deliver a polished and responsive user experience
- Support secure access using role-based permissions
- Provide a maintainable, modular code structure
- Prepare a strong foundation for future feature expansion

## Folder Structure

```bash
.
├── app/                 # Next.js App Router pages and API routes
│   ├── api/             # server-side, permission-checked route handlers
│   └── erp/             # protected ERP: dashboard, modules/, users/, settings/
├── components/          # shared UI
├── lib/                 # server/client helpers, Supabase clients, auth and rights checks
├── scripts/             # check-supabase.mjs, db-push.sh, backup-restore-test.sh
├── supabase/
│   ├── migrations/      # forward-only, timestamp-ordered schema + data migrations
│   ├── seed.sql         # synthetic demo fixtures loaded by `supabase db reset`
│   └── tests/           # SQL (and .sh concurrency) regression tests
├── tests/               # Node unit tests (*.test.mjs)
└── docs/                # sprint, DBA, UI/UX and test documentation
```

## Getting Started

1. Clone the repository
2. Install dependencies:

```bash
npm ci
```

3. Set up your environment variables:

```bash
cp .env.local.example .env.local
```

Each clone or Git worktree needs its own ignored `.env.local`; environment files are not shared between the role folders.

4. Configure Supabase credentials in `.env.local`
5. Run the development server:

```bash
npm run dev
```

6. Open your browser to:

```bash
http://localhost:3000
```

## Environment Variables

Example variables to configure:

```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

`NEXT_PUBLIC_SUPABASE_ANON_KEY` accepts the project's `sb_publishable_...` key
or its legacy anon key. Never put a secret/service-role key or database password
in these variables. `.env.local` is ignored by Git; the example contains placeholders.

Trusted server-side account checks and administrative operations use `SUPABASE_SECRET_KEY`. Set it in local `.env.local` and the deployment's server-only environment. Never rename it to a `NEXT_PUBLIC_*` variable or expose it to the browser. Public registration also requires IP-based rate limiting at the deployment edge before production use; this repository does not include a shared rate-limit service.

### S1-DEV-01: Supabase connection (issue #8)

Prerequisite: Node.js 20.9 or newer. On Windows PowerShell use `npm.cmd`
if execution policy blocks `npm.ps1`:

```powershell
npm.cmd ci
Copy-Item .env.local.example .env.local
# Fill in your project URL and publishable key locally, then:
npm.cmd run check:db
npm.cmd run dev
```

Copy the example only on first setup; do not overwrite an existing `.env.local`.
Restart the development server after changing environment variables.

`npm run check:db` sends a read-only HEAD query to the existing `product` table.
Set `SUPABASE_CHECK_TABLE` to another public HOPE table if agreed with the DB Admin.
A successful response verifies the database API connection, even when RLS returns
no visible rows. It does not prove that authenticated users have the correct rights.
Failures exit with a nonzero code; the DB Admin should check table availability,
Data API grants and RLS policies. Never disable RLS to make the check pass.

With the development server running, open `/api/health/supabase` to check the
website's server connection. Success returns `{"connected":true}`; failures return
HTTP 503. The diagnostic returns HTTP 404 in production and never returns records.

Client helpers:
- `lib/supabase/client.ts`: lazy browser client via `getSupabaseBrowserClient()`.
- `lib/supabase/server.ts`: stateless anonymous server client via
  `createSupabasePublicServerClient()`; it does not load signed-in user cookies.

## ERP Dashboard and Permissions

Admins and Superadmins manage accounts through User Management; the Rights
Management dialog assigns per-action access. New public registrations remain
regular Users with Pending approval until a Superadmin approves them.

The protected `/erp` dashboard shows module tiles only when the signed-in account
has an active right in that module. Module access is rechecked on direct URL
requests. Admins and Superadmins can open User Management; only Superadmins can
open System Settings. Pending, blocked, deleted, and unauthorized accounts are
denied protected access.

## Module Status

All six guide modules are implemented. Each is permission-checked on the server, not just hidden in the UI.

| Module | Status | Main screens |
|---|---|---|
| Customers | Implemented (Sprint 2) | List/search, create/edit, soft delete/restore with Status and Stamp |
| Products | Implemented (Sprint 2) | List/search, create/edit, soft delete/restore, price history, current price as of a date |
| Human Resources | Implemented (Sprint 3) | Employees, Jobs, Departments; job history (effective date, salary) gated by `view_job_history`; employee profile and timeline |
| Sales | Implemented (Sprint 4) | Sales list and New Sale header, line items priced as of the sale date, payments, balances per transaction and customer, soft delete/restore |
| Reports | Implemented (Sprint 4) | Seven reports with per-report rights, date range and Top N, Print / Save as PDF |
| User Management | Implemented (Sprint 1) | Approve/block users, roles, the 36-right catalogue, Superadmin audit log viewer (`/erp/settings/audit-log`) |

Users see active rows only, without Status or Stamp. Admins and Superadmins also see deleted rows, Status and Stamp.

Before opening a Pull Request, run `npm run check:db`, `npm run build`, and the
tests relevant to the task. Link the PR to its GitHub issue and request teammate
review.

## Development Workflow

- Work on the branch assigned to your team role.
- Open a Pull Request targeting `setup/initial-project-structure` and reference the related issue.
- Keep commits focused and descriptive; get teammate review before merging.

## Local Database: Setup, Reset and Seed

The app can run against the team's hosted Supabase project or a local Supabase stack.

- **Hosted project:** no Docker needed. Put the hosted project's URL and keys in `.env.local` and run `npm run check:db`. Hosted migrations are applied with `scripts/db-push.sh` (below).
- **Local stack (optional):** needs Docker and the Supabase CLI (`npx supabase`, version 3.0.0 is pinned in `package-lock.json`). Use it to rebuild the database from migrations and run the SQL tests.

```bash
npx supabase start          # local Postgres, Auth and API in Docker
npx supabase db reset       # drop, re-apply every supabase/migrations/* file in order, then load supabase/seed.sql
npx supabase status         # prints the local API URL, keys and DATABASE_URL for .env.local and the SQL tests
```

- Migrations are **forward-only**. Never edit a migration that has been merged or applied; add a new timestamped file.
- Supabase CLI v3 (3.0.0 is pinned in `package-lock.json`) does **not** wrap migration files in a transaction. A migration that uses `LOCK TABLE` (or any other statement that needs a transaction block, such as a top-level `SET LOCAL`) must start with `BEGIN;` and end with `COMMIT;`. Without that wrap, `db reset` stops with SQLSTATE 25P01.
- `supabase/seed.sql` holds synthetic demo data only, with no real employee data. It includes deleted Sale TR000125 and the separated-and-deleted employee Q9006 for the guide §4.3 walkthrough.
- Shared/hosted database: `scripts/db-push.sh` runs `supabase db push --dry-run` and asks for confirmation before pushing. Apply hosted migrations only with team authorization.
- The full inventory (43 migrations) and the final rebuild, test and backup results are in `docs/s4-dba-06-rebuild-backup-and-restore.md`.

## Tests

Unit tests (Node built-in runner, no database required):

```bash
node --test tests/*.test.mjs
```

SQL regression tests run against a disposable local database after `npx supabase db reset`. Each test rolls back its own fixtures.

```bash
for f in supabase/tests/*.sql; do
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break
done
```

- `s2_dba_03_validation_constraints.sql`, `hope_user_permission_management.sql` and the three `hope_*superadmin*` tests each need their own empty database. Leave them out of the loop above and run them separately against `HOPE_ISOLATED_DATABASE_URL` (see the file headers).
- The `supabase/tests/*.sh` concurrency scripts open parallel sessions and run only against `*_test` or empty databases. See each script's header for the variables it needs.
- `DATABASE_URL` is the local connection string printed by `npx supabase status`. Never point the tests at a hosted or production database.

Before opening a Pull Request, also run `npx tsc --noEmit` and `npm run build`.

## Backup and Restore

`scripts/backup-restore-test.sh` makes a custom-format `pg_dump` of a **non-production** database. It restores the dump into a new database and checks that the core table row counts match. It refuses to run unless all of these are set:

```bash
HOPE_BACKUP_NON_PRODUCTION=YES \
HOPE_BACKUP_SOURCE_DB=<name ending in _test> \
HOPE_RESTORE_DB=hope_restore_test_<suffix> \
  scripts/backup-restore-test.sh
```

Connection settings come from the standard `PGHOST` / `PGPORT` / `PGUSER` / `PGPASSFILE` environment variables. Never pass passwords on the command line. The hosted project is on the Supabase Free plan, which has no managed backups, so take operator-managed exports before any hosted migration.

## Notes

See `docs/` for the sprint boards, DBA contracts and test cases.

## License

This project is currently under active development and does not yet have a final license declaration.
