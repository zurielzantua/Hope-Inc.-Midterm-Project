# S3-TST-01 — Department and Job verification

Issue: [#126](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/126).
Run: 2026-12-09, integrated app with local Supabase (43 migrations).
Node tests and SQL review used integration snapshot `ed1f583`.

| ID | Reproduction and expected result | Observed |
| --- | --- | --- |
| HR-DJ-01 | Sign in as Admin and request `GET /api/department` and `GET /api/job`; both lists should load. | Pass — both returned 200 on the running local app. |
| HR-DJ-02 | Run the Department and Job Node suites; submit missing/extra fields, duplicate codes, and valid create/edit inputs. | Pass — malformed inputs were rejected, duplicates produced conflict responses, and allowed writes were accepted by the handler fixtures. |
| HR-DJ-03 | Exercise Active/Inactive/All, search, and status actions as Admin and User. | Pass — list suites verify role-limited records, filtering, and read/action rights; a User cannot restore inactive rows. |
| HR-DJ-04 | Run the HR parent rules SQL test with an active history child; attempt deletion, remove the blocker, then retry. | Pass — the database enforced the parent dependency rule and allowed the legal transition. |

Re-run:

```sh
node --test tests/s3-dev01-department.test.mjs tests/s3-dev02-job.test.mjs
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/s3_dba_04_hr_parent_rules.sql
```

The live run covered list access; the automated tests cover the mutation and
role matrix. Repeat the browser walkthrough on the submitted deployment.
