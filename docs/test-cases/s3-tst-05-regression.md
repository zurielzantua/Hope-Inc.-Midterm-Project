# S3-TST-05 — Sprint 1–2 regression after HR integration

Issue: [#106](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/106).
Run: 2026-12-09, snapshot `ed1f583`, local app and 43-migration Supabase.

| Regression check | How to reproduce | Observed |
| --- | --- | --- |
| Registration, approval, rights, login | Register a synthetic User, approve as Superadmin, assign limited rights, and log in using the first-password invitation. | Pass — real application and local mailbox flow completed. |
| Password reset and invitation replay | Run `tests/dev04-password-reset*.test.mjs` and `tests/dev03-first-password*.test.mjs`. | Pass — automated coverage; a hosted email delivery and reset walkthrough was not run. |
| Customer CRUD and role checks | Run `tests/s2-dev0[123]-customer*.test.mjs`, then the child-lock SQL test. | Pass — handler and database checks passed. |
| Product CRUD, Price History and effective price | Run `tests/s2-dev0[4567]-*.test.mjs` and `supabase/tests/s2_dba_06_product_prices_as_of.sql`. | Pass — effective-date, lifecycle and authorization coverage passed. |
| Customer/Product required fields | Run `supabase/tests/s2_dba_03_validation_constraints.sql` in an empty disposable PostgreSQL instance. | Pass — fixture created from scratch; the script is not intended for an already-migrated database. |

Full integration Node run: 546 passed; TypeScript passed. Hosted reset delivery
remains a separate release check.
