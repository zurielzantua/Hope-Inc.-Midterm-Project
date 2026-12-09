# Sprint 2 PR definition of done

Agreed checklist for every task PR from Sprint 2 onward. It matches what the grading sheet counts
as a valid PR: merged, linked to its issue, approved by a teammate, and non-trivial.

## Before opening

- [ ] Branch named after the task (`s2/dev-03`, `s3/tst-02`, …) and based on `setup/initial-project-structure`.
- [ ] Commits authored by the task's role owner, with the task ID in the message.
- [ ] `node --test tests/*.test.mjs` and `npx tsc --noEmit` pass locally.
- [ ] Migrations run cleanly with `npx supabase db reset` when the PR adds one.

## The PR itself

- [ ] Opened by the role owner from their own GitHub account.
- [ ] Title `<Task ID>: <type>(<scope>): <summary>`.
- [ ] Description starts with `Related issue: #N`, then Summary, Changes and Validation.
- [ ] The role owner is the assignee and the issue is linked under Development.
- [ ] Contains only that task's changes.

## Review and merge

- [ ] Approved by a teammate who is not the author.
- [ ] Review comments answered or resolved.
- [ ] Merged by the Scrum Master with **Create a merge commit**, in the order of the merge list.
- [ ] The issue closes when the PR merges.
