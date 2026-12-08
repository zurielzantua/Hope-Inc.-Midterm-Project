# Supabase

This folder contains the database setup for Hope, Inc. ERP.
SQL migrations are stored in `supabase/migrations/`.

## One-time setup

1. Clone the project, then run the following commands from `Hope-Inc.-Midterm-Project`, the folder containing `package.json` and `.git`:

   ```bash
   git checkout your-feature-branch
   npm install
   ```

2. Ask the DB Admin to invite you to our shared Supabase project.
3. Log in and link the project:

   ```bash
   npx supabase login
   npx supabase link --project-ref xpfojvcfhudwtritpofx
   ```

   Linking asks for the database password. Get it privately from the DB Admin.
4. Check the connection:

   ```bash
   npx supabase migration list
   ```

## Environment variables

Copy `.env.local.example` to `.env.local` in the project root and fill its placeholders. Public client configuration uses:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://xpfojvcfhudwtritpofx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ask the DB Admin or copy from the Supabase dashboard>
```

Registration and trusted account-management operations also require
`SUPABASE_SECRET_KEY`. Ask the DB Admin for it through the team's private
channel and keep it server-only: do not prefix it with `NEXT_PUBLIC_` and never
commit the real value or `.env.local`.

## Running migrations

Only the DB Admin pushes migrations. Tell the team before pushing because this database is shared. From the project root, run:

```bash
./scripts/db-push.sh
```

The script first shows a dry run, then asks for confirmation before pushing.

## S1-DBA-03 account and permission contract

The `20261102000001_hope_accounts_permissions.sql` migration creates:

- `app_user`, keyed by the Supabase Auth `auth.users.id` UUID
- `role`, `module`, `right_catalog`, and `user_permission`
- active-row views for each soft-deletable catalogue/permission table

`app_user.role_id` defaults through `default_user_role_id()` to the seeded
`role.role_code = 'user'` row. `account_state` defaults to `pending`, and
`is_blocked` defaults to `false`. DBA-05 must seed the three roles before
registration can create an application-user profile.

Registration is a trusted server-side two-step operation: create the
Supabase Auth user first, then insert `app_user` with the returned UUID,
first/last name, and email. The database supplies the regular User role and
Pending state; clients must not supply elevated role, approval, or blocked
values. If profile creation fails, the trusted backend must clean up or
handle the Auth user as a partial-registration failure.

The public `authenticated` role can read its own approved, non-blocked,
non-deleted profile and permissions, and can read non-deleted catalogues only
when its account is approved and non-blocked. Pending, blocked, and deleted
accounts cannot read protected records. Active-row views use
`security_invoker = true`, so their source-table RLS policies are enforced.

There are no client write policies for account or permission data; provisioning,
approval, role changes, and permission grants/revocations must use a trusted
server-side operation. The default role lookup is executable only by
`service_role`.
Soft deletion is performed by setting `is_deleted = true`; restoration clears
that flag on the existing record.

## Sprint 2 Customer and Product lists

Use `customer_active` and `product_active` for active-only lists. These existing
views filter soft-deleted rows and run with the caller's privileges, so the
base-table RLS policies still apply. The DBA-01 partial indexes support active
list ordering by customer name and product description; primary-key indexes
already cover customer and product identifiers. Keep inactive-row access on a
server-side path that first authorizes the administrator, and tune
substring-search indexes after the actual query operators are measured in
DBA-06.

## First-password and password-reset RLS behavior

`20261104000001_hope_first_password_rls.sql` originally required the trusted
Supabase Auth JWT claim `app_metadata.hope_first_password_complete` to be
exactly `true` before an authenticated user could read `role`, `module`,
`right_catalog`, `app_user`, or `user_permission`.

`20261113000001_hope_first_password_onboarding_fix.sql` replaces that
JWT-only check with `public.has_completed_first_password()`, a locked-down
`SECURITY DEFINER` helper that returns true when the signed-in `auth.users`
row has a non-empty `encrypted_password`. Supabase's native invite and
password-reset flows set that password directly, so the database no longer
depends on a server-side Admin API call or a JWT refresh to unlock RLS.

A signed-in, non-blocked, non-deleted user can read their own `app_user`
row while `account_state = 'pending'`, so the onboarding screen can show the
pending state, and role names are readable to signed-in active accounts.
Module, rights-catalogue, and permission reads still require an approved,
non-blocked account with a password. Blocked and soft-deleted accounts remain
denied.

The database cannot process the invite or recovery link itself. The
application must implement the Auth callback and set-password page, and the
hosted Supabase project must have the deployed Site URL and redirect URLs
configured.

## Email delivery and invite links

The database accepts any valid email address; `app_user.email` has no domain
check or email-domain allow-list. Delivery is handled by Supabase Auth.
Supabase's built-in hosted mailer has a low send rate and only delivers to
addresses associated with the project's organization. Configure custom SMTP
before sending to Yahoo, school, or other external addresses.

For a deployed app, set `HOPE_APP_URL` and Supabase Auth's Site URL to the
public application origin. Allowlist the exact `/set-password` and
`/reset-password` routes in Supabase Auth Redirect URLs. In local development,
the loopback patterns in `supabase/config.toml` apply only to a local
`supabase start` stack. The hosted project must be configured in the dashboard
or with the Management API; never commit SMTP passwords or API keys.

Invite and recovery links are single-use and expire. Opening a link more than
once, or letting a mail client prefetch it, can produce an expired or invalid
link. The app must handle the link's `code`/`token_hash` (or implicit-flow
URL hash), establish the session, and then call
`supabase.auth.updateUser({ password })` on a set-password page. Admin-sent
invites cannot use a PKCE code verifier created in the admin's browser, so use
the token-hash/OTP verification flow or implicit flow for invites.

Password recovery is stricter: the recovery email supplies its one-time
`token_hash` in the URL fragment, and the server redeems it with
`verifyOtp({ type: 'recovery' })`. Only that successful redemption creates the
short-lived, signed `hope_password_recovery` cookie, bound to the verified
Supabase user and session. The status and completion endpoints require that
binding; an ordinary authenticated session or caller-supplied access/refresh
tokens are not proof of a recovery link. The signing key is the existing
server-only `SUPABASE_SECRET_KEY`. This protects the local reset endpoint but
does not replace an isolated end-to-end test of email delivery and link expiry.

Creating an Auth user does not create an `app_user` row. The trusted
registration/provisioning path must insert it with `service_role`; a migration
cannot create Auth users or passwords safely.

### Provisioning an invited account

Supabase's invite creates only the `auth.users` row. To create the matching
pending profile once, run this in the SQL editor, replacing the email (do not
commit personal addresses):

```sql
WITH target AS (
    SELECT id,
           email,
           COALESCE(raw_user_meta_data ->> 'first_name', split_part(email, '@', 1)) AS first_name,
           COALESCE(raw_user_meta_data ->> 'last_name', '') AS last_name
      FROM auth.users
     WHERE lower(email) = lower('member@example.com')
)
INSERT INTO public.app_user (auth_user_id, first_name, last_name, email, role_id, account_state)
SELECT target.id,
       target.first_name,
       target.last_name,
       target.email,
       (SELECT role_id FROM public.role WHERE role_code = 'user' AND NOT is_deleted),
       'pending'
  FROM target
ON CONFLICT (auth_user_id) DO NOTHING;
```

To make a team member an approved Superadmin after they accept the invite,
update the row deliberately:

```sql
UPDATE public.app_user
   SET role_id = (SELECT role_id FROM public.role WHERE role_code = 'superadmin' AND NOT is_deleted),
       account_state = 'approved'
 WHERE lower(email) = lower('member@example.com');
```

This bypasses the application approval flow. Limit it to the initial S1-DBA-05
team accounts, and never store the email list or passwords in the repository.

## S1-DBA-04 password-reset token contract

The `20261102000003_hope_password_reset_tokens.sql` migration creates
`password_reset_token` for the trusted server-side recovery workflow. It stores
the Supabase Auth user ID, a one-way `token_hash` (`bytea`), `created_at`,
`expires_at`, and single-use state through `used` and `used_at`. It does not
store passwords or plaintext reset tokens, and it has no audit or soft-delete
trigger because expiry and redemption are the lifecycle.

Supabase Auth remains the owner of password management and its native recovery
session/link flow (`resetPasswordForEmail()` followed by `updateUser()`). The
table satisfies the planned application token-record contract only if DEV-04
chooses and documents one coherent integration; it must not introduce a second
independent recovery flow accidentally.

RLS is enabled with no client policies. `anon` and `authenticated` have no
table privileges; only the trusted `service_role` receives table access. A
trusted backend must hash the presented high-entropy token using the same
algorithm before lookup, require `used = false AND expires_at > now()`, verify
the intended `auth_user_id`, and redeem it with one conditional transaction:

```sql
UPDATE password_reset_token
   SET used = true, used_at = now()
 WHERE password_reset_token_id = $1
   AND auth_user_id = $2
   AND NOT used
   AND expires_at > now()
RETURNING auth_user_id;
```

The returned row is the only success signal; zero rows means expired, already
used, or mismatched. The update must occur in the same trusted transaction as
the token validation so concurrent redemption attempts cannot both succeed.
Because Supabase Auth password updates are a separate service operation, DEV-04
must handle an Auth-update failure after the token claim without allowing the
token to be reused. DEV-04 still owns request handling, email delivery,
callback/new password UX, session handling, and end-to-end expiry/reuse tests.
No live database deployment is performed by this migration change.

### S1-DEV-04 decision: reset uses Supabase Auth recovery, not this table

The password reset flow is built on Supabase Auth's own recovery link. The
`password_reset_token` table above is kept, but the application does not read
or write it.

How the reset works:

1. **Forgot password** (`POST /api/auth/password-reset/request`) calls
   `resetPasswordForEmail()` with the app's `/reset-password` page as the
   redirect. The response is the same for known and unknown addresses, so the
   endpoint does not reveal which emails have accounts.
2. Supabase Auth sends the recovery email. The link carries a one-time
   `token_hash`; Supabase Auth stores, expires and invalidates that token.
3. **Verify** (`POST /api/auth/password-reset/verify`) redeems the token with
   `verifyOtp({ type: 'recovery' })`. Only a successful redemption sets the
   signed, HTTP-only `hope_password_recovery` cookie (15 minutes), bound to the
   verified user and session.
4. **Complete** (`POST /api/auth/password-reset/complete`) requires that cookie
   and calls `updateUser({ password })`. An ordinary signed-in session, or
   tokens supplied by the caller, are not accepted as proof of a recovery link.

Why the `password_reset_token` table is not used:

- Supabase Auth already issues, hashes, expires and single-uses the recovery
  token. Writing a second token to this table would create the second,
  independent recovery flow that the contract above warns against.
- The Auth password update is a separate service call, so the table could not
  claim the token and change the password in one transaction. Relying on the
  Auth token avoids a claimed-but-not-applied token state.
- The application never sees a plaintext reset token, so it has nothing to
  hash into the table.

The table and its grants stay in place (migrations are forward-only). If the
team later moves to an application-issued token, this section and the reset
endpoints must change together. Email delivery and link expiry still need an
end-to-end check against a real mailbox.

## S1-DBA-05 catalogue seed contract

`20261103000001_hope_seed_catalogues.sql` seeds the three default roles
(`superadmin`, `admin`, and `user`), the five business modules (`customer`,
`product`, `human_resources`, `sales`, and `reports`), and the 36 action rights
specified by the Sprint 1 requirements. It is idempotent: matching
soft-deleted seed rows are restored, while active rows and their IDs are
preserved. Conflicting active catalogue names or right-to-module assignments
fail the migration instead of being silently overwritten.

The migration does not create Supabase Auth users, initial superadmin
accounts, or passwords. Those accounts require an authorized provisioning
flow and one-time password setup links.

The HTML prototype's five module-level `.view` switches are visibility
controls, not additional action rights. Developers should use the module
catalogue and the user's module-level visibility decision to gate navigation
and screens, then use the 36 `right_catalog` rows for action authorization.
Do not add those `.view` switches to the action-right count or duplicate them
as `right_catalog` rows unless a separately approved schema change introduces
explicit module-visibility permissions.

After applying the migration, the DB Admin can verify the seed with:

```sql
SELECT role_id, role_code, role_name, is_deleted
FROM public.role
ORDER BY role_code;

SELECT module_id, module_code, module_name, is_deleted
FROM public.module
WHERE NOT is_deleted
ORDER BY module_code;

SELECT count(*) AS active_right_count
FROM public.right_catalog
WHERE NOT is_deleted;

SELECT public.default_user_role_id();
```

## S1-DBA-06 audit actor contract

`audit_user()` attributes trigger-generated audit rows to `auth.uid()`, which
comes from the verified Supabase request JWT. It deliberately ignores the
legacy `app.username` setting, so a browser cannot forge `audit_log.action_by`.
The same actor is used by `audit_stamp()`, preserving ADD, EDIT, DELETE, and
RESTORE stamp behavior.

Service-role requests do not carry the initiating human user in the database
context. They are therefore recorded as `system:service_role` (and other
trusted database roles as `system:<database-role>`), not as the connection
role pretending to be a human. A trusted server that needs human attribution
must execute the business mutation using that user's verified Supabase
access-token context; it must not pass an arbitrary username or UUID through a
browser-callable SQL function. If a server must use service-role credentials,
the resulting event is intentionally system-attributed and the server should
retain its request/user correlation in application logs.

## Creating a new migration

1. From the project root, create a migration:

   ```bash
   npx supabase migration new your_migration_name
   ```

2. Write your SQL in the new file under `supabase/migrations/`.
3. Never edit a migration that has already been pushed. Open a PR with your new migration.

## Troubleshooting

- **`supabase: command not found`** — Use `npx supabase ...`; the CLI is not installed globally.
- **Linking asks for a ref, not a URL** — Use the project ref `xpfojvcfhudwtritpofx`, not the project URL.
- **Commands fail or files seem missing** — Run commands from `Hope-Inc.-Midterm-Project`, the folder containing `package.json` and `.git`.

## Rules

- Never commit `.env.local`, passwords, anon keys, or the service role key.
- Never commit directly to `main`.
