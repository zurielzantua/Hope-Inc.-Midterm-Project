# S1-UIX-04 — High-fidelity screen handoff

These design references accompany Student Guide figures 2–8 and 35–40. The artwork is illustrative; current behavior follows the guide and Sprint Task Plan.

| Screen | Visual reference | Implementation notes |
|---|---|---|
| Sign In | [Final login mockup](final-login.png) | Use labelled email and password inputs, access to password recovery, and a clear error message near the form. |
| Register | [Final registration mockup](final-register.png) | Explain pending approval and password setup after approval. Do not offer role selection. |
| Main Page | [Dashboard mockup](main-page.png) | Use module cards, quick actions and live statistics. Show the signed-in identity and role. Hide unavailable navigation. |
| User Management | [User Management mockup](user-management.png) | Managers see statuses and appropriate actions. Admin rows are read-only to Admins; Superadmins are hidden from them. |
| Rights | [Rights mockup](rights-dialog.png) | Group the 36 action rights under their modules. Enable a module independently of its action checkboxes, so managers can grant read-only access. All and None apply to the current group. |

The signed-in desktop shell uses a sidebar; narrow screens stack navigation above content. Keep labelled focusable controls and preserve access to table actions via horizontal scrolling.
