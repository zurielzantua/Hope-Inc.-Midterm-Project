# S1-DBA-06: audit actor contract (service-role writes)

## Problem

Business writes go through the server-side service-role Supabase client.
In those requests `auth.uid()` is `NULL`, so every `stamp` and
`audit_log.action_by` recorded `system:service_role` instead of the ERP user
(guide §2.3, §4.3: stamps such as `EDITED user1 2026-10-13 1:01 PM`).

## Contract

| Side | Rule |
|---|---|
| App (Developer) | The service-role client sends `x-hope-actor: <auth user uuid>` on every request made for a logged-in user. The uuid comes **only** from the server-verified session (`supabase.auth.getUser()` / the existing verified-session helper), never from the request body, query string or client headers. Without a verified session the header is omitted. |
| DB (`public.audit_user()`) | 1. `auth.uid()` set → that user's `app_user.email` (the uuid if no profile row exists). 2. `current_user = 'service_role'` and `request.headers->>'x-hope-actor'` is a well-formed uuid of an existing `app_user` → that user's email. 3. Otherwise → `system:<role>` (unchanged). |

- The header is ignored for every role other than `service_role`, so `anon`
  and `authenticated` callers cannot spoof another identity.
- Readable identity is `app_user.email`. The schema has no username column.
  It is truncated to 50 characters to fit `audit_log.action_by VARCHAR(50)`.
- `audit_stamp()` follows the guide §2.3 format since
  `20261208110000_s1_dba_06_guide_stamp_format.sql`:
  `<CREATED|EDITED|DELETED|RESTORED> <actor, max 31 chars> <YYYY-MM-DD H:MI AM|PM>`
  (Asia/Manila), e.g. `EDITED user1@hope.test 2026-10-13 1:01 PM`. The 31-char
  actor limit keeps the longest stamp within `VARCHAR(60)`; `audit_log.action_by`
  keeps the full actor and `audit_log.action` keeps ADD/EDIT/DELETE/RESTORE.
  The same migration rewrote existing stamps from both older formats
  (`ADD system 2026-12-08 01:15 AM`, `ADD user@x 20261208 01:31`) without
  writing audit_log rows; see the migration header.
- `public.audit_actor_label(uuid)` (SECURITY DEFINER) resolves the email. It
  returns `NULL` unless the uuid is the caller's own verified `auth.uid()` or
  the session role is `service_role`, so it cannot be used to enumerate accounts.

## Files

- Migration: `supabase/migrations/20261207090000_s1_dba_06_audit_actor_header.sql`
- Stamp format: `supabase/migrations/20261208110000_s1_dba_06_guide_stamp_format.sql`,
  test `supabase/tests/s1_dba_06_guide_stamp_format.sql`.
- Test: `supabase/tests/s1_dba_06_audit_actor_header.sql`. It covers service_role
  with a valid header, invalid, unknown, decorated or missing header, malformed
  headers JSON, an anon and an authenticated spoof attempt, and a JWT user
  without a profile row.

## Developer integration

App wiring (adding the header to the service-role client from the verified
session) belongs to the Developer task S4-DEV-08.
