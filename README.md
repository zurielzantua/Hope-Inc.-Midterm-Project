# HOPE, Inc. ERP

The HOPE, Inc. ERP is a web application for managing customers, products, human resources, sales, reports and user accounts. It is built with Next.js (App Router), React, TypeScript, Tailwind CSS and Supabase, and it implements the six modules of the HOPE ERP student guide (§1.1).

**Live site:** <https://hope-erp-rho.vercel.app>

## Contents

1. [What it does](#what-it-does)
2. [Roles and access](#roles-and-access)
3. [Accounts and sign-in](#accounts-and-sign-in)
4. [Tech stack](#tech-stack)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Environment variables](#environment-variables)
8. [Continue with Google](#continue-with-google)
9. [Database](#database)
10. [Testing](#testing)
11. [Deployment](#deployment)
12. [Business rules worth knowing](#business-rules-worth-knowing)
13. [Security](#security)
14. [Design system](#design-system)
15. [Team and workflow](#team-and-workflow)
16. [Documentation](#documentation)
17. [License](#license)

## What it does

| Module | What you can do |
|---|---|
| Customers | List and search, create, edit, soft delete and restore. Active, Inactive and All tabs with counts for Admins. |
| Products | List and search, create, edit, soft delete and restore. Price history with effective dates, and a Current Price column that shows the latest price not in the future (or "—"). |
| Human Resources | Employees, Jobs and Departments. Job history per employee (effective date, job, department, salary); the row with the latest effective date is the current job. |
| Sales | Sales list with totals calculated from the lines. New Sale header with an auto-numbered Transaction No., Customer and Employee drop-downs, line items priced as of the sale date, payments (official receipts), and balances per sale and per customer. |
| Reports | Seven read-only reports: Top Sales, Top Customers, Top Products, Product Master List, Active Employees, All Employees and Employee Job History. Date range and Top N filters, and Print / Save as PDF. |
| User Management | Approve or block accounts, designate Admins, and manage the 36-right catalogue and module access per User. Superadmins also get the Audit Log and System Settings. |

Every record carries a **Status** (Active or Inactive for soft-deleted rows) and a **Stamp** (latest action, who did it and when). Nothing is hard-deleted.

## Roles and access

| Role | Sees | Can do |
|---|---|---|
| Superadmin | Every module, User Management, Audit Log, System Settings | Everything, including approving accounts, designating Admins and blocking users. |
| Admin | Every module and User Management; no Audit Log or System Settings | Every action in the business modules, including soft delete and restore. Cannot approve accounts, designate Admins or manage Superadmins. |
| User | Only the modules switched on for the account | Only the actions granted in the Rights dialog. Sees active rows only, without Status or Stamp. |

Registrations always start as `User` with `pending` approval. Pending, blocked and deleted accounts cannot sign in. The sidebar and Quick Actions are built from the account's role and rights, and **every page and API route re-checks them on the server**, so hiding a button is never the only protection.

## Accounts and sign-in

1. **Register** (Register tab on the landing page) with first name, last name and email. The account is created as `User` / `pending`.
2. **Approval:** a Superadmin approves it in User Management. For an email-and-password account the approval sends a **setup invitation** by email.
3. **Setup invitation:** the email contains a one-time link to the set-password page. Open it, choose Verify invitation, set a password, then sign in.
4. **Continue with Google:** registering with Google creates a pending account the same way. Once a Superadmin approves it, signing in with Google works with no setup email.
5. **Forgot password:** the sign-in page links to a reset form. A one-time link is emailed; it works once and the old password stops working after the reset. The response is the same for known and unknown emails, so accounts cannot be probed.

Failed sign-ins show one generic message for wrong passwords, pending, blocked and unknown accounts.

## Tech stack

- Next.js 16 (App Router) with React 18 and TypeScript
- Tailwind CSS and the Phosphor icon set
- Supabase: Auth, Postgres with Row Level Security, and the Data API
- Node's built-in test runner and Playwright
- Hosting: Vercel for the app, Supabase for the database and auth

## Project structure

```text
.
├── app/                 # App Router pages and server route handlers
│   ├── api/             # permission-checked JSON routes
│   ├── erp/             # protected ERP: dashboard, modules/, users/, settings/
│   └── ui/              # shared UI components (tables, panels, badges, buttons)
├── lib/                 # Supabase clients, auth, rights checks and per-module logic
├── scripts/             # env, signed-out, contrast and database helper scripts
├── supabase/
│   ├── migrations/      # forward-only, timestamp-ordered schema and data migrations
│   ├── checks/          # read-only integrity checks, safe for any environment
│   ├── tests/           # SQL and shell regression tests (disposable databases only)
│   └── seed.sql         # synthetic demo data for local databases
├── tests/               # Node unit tests (*.test.mjs)
├── e2e/                 # Playwright smoke tests
├── docs/                # sprint records, DBA contracts, UI/UX and test documentation
└── DESIGN.md            # design system
```

## Getting started

Requires Node.js 20.9 or newer. On Windows PowerShell use `npm.cmd` if execution policy blocks `npm.ps1`.

```bash
npm ci
cp .env.local.example .env.local   # then fill in your Supabase values; never overwrite an existing file
npm run check:db                   # read-only connection check
npm run dev
```

Open <http://localhost:3000>. Each clone or Git worktree needs its own ignored `.env.local`. Restart the dev server after changing environment variables.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | The `sb_publishable_...` key or the legacy anon key |
| `SUPABASE_SECRET_KEY` | **server only** | Trusted account checks and admin operations. Never expose it to the browser or rename it to `NEXT_PUBLIC_*`. |
| `HOPE_APP_URL` | server | The app's public URL; used in invitation and reset links |
| `HOPE_FIRST_PASSWORD_SETUP_ENABLED` | server | `true` turns on the setup-invitation flow |
| `NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED` | public | `true` enables Continue with Google (see below) |
| `SUPABASE_CHECK_TABLE` | server | Public table used by `npm run check:db` (default `product`) |

`.env.local` is ignored by Git; `.env.local.example` holds placeholders. Run `node scripts/check-env.mjs` to confirm the required settings are present and no secret is exposed through a `NEXT_PUBLIC_` variable. Public registration also needs IP-based rate limiting at the deployment edge; this repository does not include a shared rate-limit service.

## Continue with Google

The button posts to `/api/auth/google`, which starts a Supabase OAuth (PKCE) redirect to Google. Google returns to `/auth/callback`, which exchanges the code for a session and then applies the same account rules as the password login:

- a Google account with no HOPE account becomes a new pending `User`; nobody is approved automatically;
- pending, blocked, deleted and not-yet-set-up accounts are refused with the same messages as the password login, and the Google session is signed out;
- if the email already belongs to a HOPE account that Supabase did not link to the Google identity, sign-in is refused.

Setup (needs your own Google Cloud OAuth client; never commit its secret):

1. In Google Cloud Console create a Web OAuth client and add the Supabase callback as an authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback` (locally `http://127.0.0.1:54321/auth/v1/callback`).
2. Hosted Supabase: enable Google under Authentication → Providers and paste the client ID and secret. Local Supabase: export `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, set `enabled = true` under `[auth.external.google]` in `supabase/config.toml` (keep that edit local) and restart Supabase.
3. Under Authentication → URL Configuration, allow `<app url>/auth/callback`, `<app url>/set-password` and `<app url>/reset-password`.
4. Set `NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED=true` and restart or redeploy. While it is `false` the button is shown disabled with a note.

The callback logic is unit-tested with mocks; the full Google round trip needs real Google credentials.

## Database

The app runs against the hosted Supabase project or a local Supabase stack.

- **Hosted:** no Docker needed. Put the project's URL and keys in `.env.local` and run `npm run check:db`. Apply hosted migrations with `scripts/db-push.sh`, which runs `supabase db push --dry-run` first and asks for confirmation. Do it only with team authorization.
- **Local (optional):** needs Docker and the Supabase CLI (`npx supabase`; version 3.0.0 is pinned).

```bash
npx supabase start       # local Postgres, Auth and API in Docker
npx supabase db reset    # re-apply every migration in order, then load supabase/seed.sql
npx supabase status      # prints the local URL, keys and DATABASE_URL
```

- Migrations are **forward-only**. Never edit a merged or applied migration; add a new timestamped file. There are currently 43.
- Supabase CLI 3 does not wrap migration files in a transaction. A migration that uses `LOCK TABLE` or a top-level `SET LOCAL` must start with `BEGIN;` and end with `COMMIT;`.
- `supabase/seed.sql` is synthetic demo data only.
- Read-only integrity checks in `supabase/checks/` can run against any environment, including production:

```bash
for f in supabase/checks/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break; done
```

`sales_integrity.sql` prints a notice about three HopeDB sample payments dated before their sale (OR000001, OR000044, OR000051). That is expected and the data must not be "fixed".

- **Backup:** the hosted project is on the Supabase Free plan, which has no managed backups. Export the data before any hosted migration. `scripts/backup-restore-test.sh` dumps and restores a **non-production** database and compares core row counts; it refuses to run unless `HOPE_BACKUP_NON_PRODUCTION=YES`, `HOPE_BACKUP_SOURCE_DB` (ending in `_test`) and `HOPE_RESTORE_DB` are set. Never pass passwords on the command line.

The migration inventory and the rebuild, test and backup results are in `docs/s4-dba-06-rebuild-backup-and-restore.md`.

## Testing

```bash
node --test tests/*.test.mjs    # unit tests, no database needed (621 tests; 3 are skipped without a live account)
npx tsc --noEmit                # type check
npm run build                   # production build
node scripts/check-contrast.mjs # WCAG 2.2 AA contrast check of the design tokens
```

- **SQL regression tests** run against a disposable local database after `npx supabase db reset`; each rolls back its own fixtures:

  ```bash
  for f in supabase/tests/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break; done
  ```

  `s2_dba_03_validation_constraints.sql`, `hope_user_permission_management.sql` and the three `hope_*superadmin*` tests each need their own empty database; run them separately against `HOPE_ISOLATED_DATABASE_URL` (see the file headers). The `*.sh` concurrency scripts open parallel sessions and run only against `*_test` or empty databases. **Never point these tests at a hosted or production database.**
- **Smoke tests** (`npm run test:e2e`, Playwright) check the login page, a wrong password, and, when `HOPE_SMOKE_EMAIL` and `HOPE_SMOKE_PASSWORD` are set, sign-in and the main page. `HOPE_SMOKE_BASE_URL` selects the site under test and `HOPE_E2E_CHANNEL` reuses an installed browser. Cases are described in `docs/test-cases/smoke-test-cases.md`.
- **Signed-out check:** `scripts/check-signed-out.mjs` confirms protected routes return 401 against a local build.
- **CI:** `.github/workflows/verify.yml` runs the unit tests and the type check on every pull request to `setup/initial-project-structure`.

Before opening a pull request, run `npm run check:db`, `npx tsc --noEmit`, `npm run build` and the tests relevant to the task.

## Deployment

The app is deployed on Vercel and uses a hosted Supabase project. Steps and a smoke test are in `docs/sprint-4-hosted-deployment-runbook.md`. In short:

1. Back up the hosted database, then apply any pending migrations with `scripts/db-push.sh`.
2. Run the read-only checks in `supabase/checks/` against the hosted database; every one must pass.
3. In Vercel, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`, `HOPE_APP_URL`, `HOPE_FIRST_PASSWORD_SETUP_ENABLED`, `NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED` and `SUPABASE_CHECK_TABLE`. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.
4. In Supabase → Authentication → URL Configuration, allow `/auth/callback`, `/set-password` and `/reset-password` on the deployed URL. Without this, Google sign-in and email links will not return to the site.
5. Smoke test: signed out, `/api/auth/me` and `/api/sales` must return 401. Sign in as each role, open a sale's details, record a payment, run a Top report with Print / Save as PDF, and open the Audit Log as Superadmin.

Note: the Vercel Hobby plan allows 100 deployments per day, and every merge to the production branch counts as one. Merging many pull requests in a row can exhaust the limit and leave the site on an older build until it resets.

## Business rules worth knowing

- **Soft delete:** a record is marked Inactive, never removed. A record with active dependents cannot be deleted (a Product with active prices, an Employee with active job history or sales, a Sale with active lines or payments). Delete children first.
- **Prices:** a product's current price is the active price row with the latest effective date that is not in the future. A sale line stores the unit price in effect on the **sale date**, so later price changes never alter old sales.
- **Quantities** are decimal (two places) because some units are measured, for example meters and liters.
- **Sales:** the Transaction No. is assigned by the system. The salesperson must have been employed on the sale date. Line items must have a price on that date, and a product can appear once per sale.
- **Payments:** a payment cannot be dated before its sale. Overpayment is allowed but flagged on the balance, because the guide defines no payment cap.
- **Employees:** a separation date cannot be earlier than the hire date. Birth dates and salaries are personal data and are protected by the HR rights (`view_job_history`).

## Security

- Row Level Security is enabled on every table; the Data API only exposes what the policies allow.
- Role, module access and action rights are enforced on the server for every page and API route, in addition to RLS.
- All input is validated before it is written; error messages do not reveal which accounts exist.
- Secrets stay out of version control. `SUPABASE_SECRET_KEY` is server-only.
- Setup and reset links are one-time and are verified by the server before a password can be set.

## Design system

The interface follows the landing page's identity across the whole app: a deep navy theme with teal actions and bronze accents, a persistent sidebar and header, and shared table, panel, badge and button components in `app/ui/`. `DESIGN.md` is the single source of truth for tokens and components; `docs/ui-ux/redesign/` holds the audit, component guide and verification notes. The colour tokens are checked against WCAG 2.2 AA by `scripts/check-contrast.mjs`.

## Team and workflow

| Role | Member |
|---|---|
| Developer | gabrielzantua |
| DB Admin | marcoasegurado |
| Tester | laurencechua |
| UI/UX | ElishLim |
| Scrum Master | zurielzantua |

- Branch per task, named `s<sprint>/<role>-<number>` (for example `s3/dev-04`).
- Open a pull request into `setup/initial-project-structure` using `PULL_REQUEST_TEMPLATE.md`. Assign it to its owner and link the related issue.
- A teammate other than the author approves; the Scrum Master merges.
- Keep commits focused and descriptive. The team agreement is in `docs/team-working-agreement.md`.

## Documentation

- `docs/` holds sprint planning, review and retrospective records, the PR credit tracker and the demo scripts.
- `docs/s*-dba-*.md` are the database contracts (price as-of, sales totals, payment balances, report queries, audit queries and dependency rules).
- `docs/test-cases/` holds the test cases, QA reports and final sign-off.
- `docs/ui-ux/` holds wireframes, hi-fi mockups, handoff notes and the redesign records.
- `ISSUE_TEMPLATE.md`, `PULL_REQUEST_TEMPLATE.md` and `test-plan.md` define how work is tracked and tested.

## License

This is a course project and does not declare a license.
