# HOPE ERP baseline UI audit

The walkthrough used the integrated Sprint 1–4 build, with separate observations for Superadmin, Admin and a User with partial access. See the [route and rights inventory](inventory.md) for the distinction between rendered evidence and source inspection. Screenshot names below refer to `before/` in the local evidence bundle.

| Priority | Baseline observation | Evidence | Redesign response |
|---|---|---|---|
| High | The landing page claims 24k+ users, $1.8M monthly revenue, 99.9% uptime, a response time under two minutes, 86% faster reporting, and four percentage bars without measured data. | `signedout-landing-1440.png` | First redesign replaced these with factual copy; the team restored the original landing page, so the figures remain as illustrative content. The authenticated Overview shows only real, role-scoped figures. |
| High | The same page advertises payroll, recruitment, inventory, suppliers and sales forecasts outside the implemented scope. | `signedout-landing-1440.png` | Kept with the restored landing page at the team's request. |
| High | The whole desktop menu stacks before the workspace at 390 px. Common pages start far below the fold. | `sa-dashboard-390.png`, `sa-customers-390.png` | Put the menu in an on-demand drawer with a visible trigger, Escape and focus return. |
| High | Approve, Make Admin and Block change access on the first click. | `sa-users-1440.png`; source inspection | Ask for confirmation and explain the consequences. Keep the actor and target checks as implemented. |
| High | The rights modal declares `aria-modal` without making the page behind it inert. Saving does not show the scope of the change. | `sa-rights-dialog-390.png`; source inspection | Use a native modal, count selected rights per module and review grants/removals before saving. |
| High | Input boundaries and several focus/placeholder treatments are faint. | `sa-customer-add-1440.png`, `sa-sale-payments-1440.png`; theme calculation below | Strengthen field boundaries, text and focus states. |
| Medium | The public page combines display serif, monospace, glow, a grid, simulated window controls and multiple equivalent calls to action. | `signedout-landing-1440.png` | The team preferred this identity, so the whole ERP now adopts it: navy backdrop, teal actions, bronze labels and serif headings, with calmer controls inside work screens. |
| Medium | Screen title, account bar and a brand banner compete for attention. Return links and hierarchy differ by module. | `sa-products-1440.png`, `sa-job-history-1440.png`, `sa-sales-1440.png` | Keep brand and account context in the shell, and use a page title with breadcrumbs where needed. |
| Medium | Table action targets on several lists are short text links and offscreen at phone widths without a clearly named scroll region. | `sa-products-390.png`, `sa-sales-390.png`; source inspection | Use compact named actions, keep the table scrollable within the page, and allow keyboard access to the region. |
| Medium | Status on some lists is plain text. Deleted and separated employees both require reading distant columns to tell what happened. | `sa-hr-employees-1440.png`, `sa-employee-profile-1440.png` | Use status pills for record lifecycle and a separate labelled employment marker. |
| Medium | Price History makes the operative price visible in a summary, but the row that supplies it and future rows are left for the user to infer. | `sa-price-history-1440.png` | Mark Current and Scheduled from the server-provided Manila as-of date and effective date. |
| Medium | Summary amounts and sale line figures lack consistent alignment and recorded versus effective-price cues. | `sa-sale-details-1440.png`, `sa-sale-payments-1440.png` | Label transaction context, use tabular figures, and distinguish the sale line’s recorded amount from the price preview when adding a line. |
| Medium | Report forms and printed output compete with navigation and actions on screen; criteria are not grouped as a scannable applied summary. | `sa-report-top-customers-1440.png`, `sa-report-employee-job-history-390.png` | Group the criteria form, show applied criteria beside results, and include criteria and generation date on printouts. |
| Medium | No-results text often gives no recovery action; status and error feedback varies across forms. | `user-customers-noresults-1440.png`; form inventory | Offer clear search/reset where relevant, use semantic feedback, and link the employee date errors to their fields. |
| Low | The User dashboard gives unavailable shortcuts button-like emphasis and only a tooltip explanation. | `user-dashboard-1440.png` | Preserve the guide’s unavailable items as muted, non-operable text with reasons. |

### Baseline contrast samples

Ratios use relative luminance of the source color values, with translucent foregrounds composited over the stated background before calculation. They are spot checks, not an audit of every rendered state.

| Pair | Ratio | WCAG comparison |
|---|---:|---|
| Muted text `#60757F` on page `#F4F7F8` | 4.49:1 | Below 4.5:1 for normal text |
| 70% muted placeholder over white | 2.75:1 | Below 4.5:1 for normal text |
| Input outline `#DAE4E6` on white | 1.29:1 | Below 3:1 for the sole control boundary |
| 35% teal ring over white | 1.71:1 | Below 3:1 for a focus indicator distinguishable solely by this ring |
| 45% white over base navy `#163341` | 3.95:1 | Below 4.5:1 for normal text; decorative gradients can change the local result |
| White text on teal `#0B6E75` | 6.00:1 | Pass |

### References and decisions

- [SAP Fiori elements](https://ui5.sap.com/test-resources/sap/fe/core/fpmExplorer/index.html): primary reference. List-report structure puts criteria and record actions near the list; detail pages identify the selected object before showing its related data. Applied to Sales, Price History and Reports.
- [Carbon data tables](https://carbondesignsystem.com/components/data-table/usage/): size rows consistently, keep toolbar actions near the data, and provide enough room for the columns. Applied to `Table`, `Toolbar` and compact row actions. HOPE retains explicit text actions for the guide’s required labels.
- [Fluent 2 dialogs](https://fluent2.microsoft.design/components/web/react/core/dialog/usage): use a clear title, explain consequences, and provide an obvious way to cancel. Applied to record status, account actions and rights review.
- [Business Central filtering](https://learn.microsoft.com/en-us/dynamics365/business-central/ui-enter-criteria-filters) and [Odoo search](https://www.odoo.com/documentation/19.0/applications/essentials/search.html): visible criteria and clear recovery aid repeatable operator tasks. Applied to Reports and the audit filter bar; existing URL parameters remain the source of list and report filters.
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security): UI gating supports discoverability; authorization remains enforced where the data is requested. Role checks, RLS, report rights and historical-price calculations stay in the existing layers.
- [Nielsen Norman Group heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/): prioritize visibility of status, recognition, prevention, focus visibility, contrast, labels and keyboard access. Focused design searches also covered table overflow, field-linked errors, modal focus, accessible authentication and dense page layouts.

The Student Guide and prototype determine report numbering and order, wording, record fields and role affordances. The grading workbook requires substantive, issue-linked, teammate-approved merged PRs and demo evidence for sprint credit. This local redesign and its audit are separate from the sprint grade.
