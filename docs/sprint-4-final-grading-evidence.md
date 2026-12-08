# Final grading evidence handoff

Use this during the final review. Record the final commit and demo URL in your
team's submission before giving the instructor the evidence. The release
checklist describes how to demonstrate the app; this handoff says what record
to retain for each graded item.

| Graded item | Evidence to retain | Acceptance gate |
| --- | --- | --- |
| Valid task PRs, 60 points | For each member: sprint, task issue, merged PR link, and teammate approval. Verify the PR appears on the grading branch. | Count only non-trivial PRs with their own issue and teammate approval. Track each sprint separately. |
| PR quality, 15 points | One representative PR per role showing the issue, test evidence, review feedback, and its resolution. | A reviewer can reproduce or independently check the result from the description. |
| Team demos, 15 points | Date, tested commit, URL or local environment, demo roles, and outcomes for Sprints 2, 3, and 4. | Open an existing Sale Details record and reconcile it to Payments and Reports. Demonstrate a permitted action and a denied one. |
| Documentation, 10 points | README installation and local database setup, release/demo instructions, Tester sign-off, and known limitations. | A teammate starts from a clean clone and completes setup with credentials supplied through the team's approved channel. |

## Count reconciliation

| Role | Minimum per sprint | Full target across Sprints 2–4 |
| --- | ---: | ---: |
| Developer | 5 | 24 |
| DB Admin | 4 | 18 |
| Tester | 4 | 18 |
| UI/UX | 3 | 15 |
| Scrum Master | 3 | 15 |

Record approved reviews of other members' PRs separately: at most four
approved reviews are credited at 0.5 PR each. This credit goes toward the
total only. A sprint under its own minimum still loses three points.

## Submission handoff

1. Compare the count sheet to GitHub after the last merge. Keep duplicate,
   closed-unmerged, and scope-only changes out of the reported valid count.
2. Attach the resolved demo outcomes and Tester sign-off, listing any checks
   that could not be executed. Keep demo credentials and private peer feedback
   outside the repository.
3. Have a reviewer other than the Scrum Master verify the evidence and post the
   accepted commit SHA in the team's submission channel.
