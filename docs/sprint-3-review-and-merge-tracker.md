# Sprint 3 review and merge tracker

Prepared by the Scrum Master on 2026-12-09 from GitHub. Each Sprint 3 task has one row.
Tick **Approved** when a teammate other than the author approves the PR, and **Merged**
when it is merged into `setup/initial-project-structure` with a merge commit. Merge a row only after the PRs in its "Merge after"
column are merged.

| Task | Owner | Issue | PR | Merge after | Approved | Merged |
| --- | --- | --- | --- | --- | --- | --- |
| S3-DBA-01 | marcoasegurado | #132 | #352 | — | ☐ | ☐ |
| S3-DBA-02 | marcoasegurado | #125 | #353 | — | ☐ | ☐ |
| S3-DBA-03 | marcoasegurado | #121 | #354 | — | ☐ | ☐ |
| S3-DBA-04 | marcoasegurado | #117 | #355 | — | ☐ | ☐ |
| S3-DBA-05 | marcoasegurado | #115 | #356 | — | ☐ | ☐ |
| S3-DBA-06 | marcoasegurado | #109 | #357 | — | ☐ | ☐ |
| S3-DEV-01 | gabrielzantua | #130 | #198 | — | ☐ | ☐ |
| S3-DEV-02 | gabrielzantua | #127 | #323 | S3-DEV-01 | ☐ | ☐ |
| S3-DEV-03 | gabrielzantua | #123 | #324 | S3-DEV-02 | ☐ | ☐ |
| S3-DEV-04 | gabrielzantua | #119 | #325 | S3-DEV-03 | ☐ | ☐ |
| S3-DEV-05 | gabrielzantua | #116 | #326 | S3-DEV-04 | ☐ | ☐ |
| S3-DEV-06 | gabrielzantua | #114 | #327 | S3-DEV-05 | ☐ | ☐ |
| S3-DEV-07 | gabrielzantua | #111 | #328 | S3-DEV-06 | ☐ | ☐ |
| S3-DEV-08 | gabrielzantua | #107 | #329 | S3-DEV-07 | ☐ | ☐ |
| S3-SM-01 | zurielzantua | #133 | #365 | — | ☐ | ☐ |
| S3-SM-02 | zurielzantua | #129 | #367 | — | ☐ | ☐ |
| S3-SM-03 | zurielzantua | #122 | #368 | — | ☐ | ☐ |
| S3-SM-04 | zurielzantua | #112 | #370 | — | ☐ | ☐ |
| S3-SM-05 | zurielzantua | #104 | #371 | — | ☐ | ☐ |
| S3-TST-01 | laurencechua | #126 | #338 | S3-DEV-01, S3-DEV-02 | ☐ | ☐ |
| S3-TST-02 | laurencechua | #118 | #339 | S3-DEV-03, S3-DEV-04 | ☐ | ☐ |
| S3-TST-03 | laurencechua | #113 | #340 | S3-DBA-02, S3-DEV-06 | ☐ | ☐ |
| S3-TST-04 | laurencechua | #110 | #341 | S3-DEV-08 | ☐ | ☐ |
| S3-TST-05 | laurencechua | #106 | #342 | all Sprint 3 Developer PRs | ☐ | ☐ |
| S3-TST-06 | laurencechua | #105 | #343 | S3-TST-01 to S3-TST-05 | ☐ | ☐ |
| S3-UIX-01 | ElishLim | #131 | to be opened by ElishLim | — | ☐ | ☐ |
| S3-UIX-02 | ElishLim | #128 | to be opened by ElishLim | — | ☐ | ☐ |
| S3-UIX-03 | ElishLim | #124 | to be opened by ElishLim | — | ☐ | ☐ |
| S3-UIX-04 | ElishLim | #120 | to be opened by ElishLim | — | ☐ | ☐ |
| S3-UIX-05 | ElishLim | #108 | to be opened by ElishLim | — | ☐ | ☐ |

## Rules for this sprint

- Developer PRs are stacked: S3-DEV-02 to S3-DEV-08 show earlier Developer commits until those merge. Review only the commits for the task named in the title.
- Run `node --test tests/*.test.mjs` and the TypeScript check after each Developer merge; stop and report if either fails.
- After the DB Admin PRs merge, apply the new migrations once to the hosted database, then run `supabase/checks/hr_integrity.sql` read-only.
- The Scrum Master cannot approve his own PRs; ask another member to review S3-SM-01 to S3-SM-05.
