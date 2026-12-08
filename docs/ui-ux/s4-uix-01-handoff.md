# S4-UIX-01 — Sales entry and line-item wireframes

Issue: [#101 — Wireframes: sales entry and line items](https://github.com/zurielzantua/Hope-Inc.-Midterm-Project/issues/101)

## Artifact

PNG wireframe: [s4-uix-01-sales-wireframes.png](s4-uix-01-sales-wireframes.png) (1800 × 3000). It contains Admin/Superadmin and User Sales-list variants, the New Sale header, Sale Detail lines, and the permission annotations. The HTML source remains alongside it for revision.

Figma: [HOPE ERP shared design file](https://www.figma.com/design/bPy58K38J2a2SS33RpSpa9/HOPE-ERP-%E2%80%94-S2-UIX-04-States), page **S4-UIX-01 Sales Wireframes**. The PNG is placed as an image node on that page.

The wireframe follows the project’s current `Aptos, Segoe UI, Helvetica Neue` font stack and the navy/teal/bronze/cloud/surface palette from `app/globals.css`. Field labels, minimum control height, button shape, table treatment, and focus outline mirror the current ERP UI.

## Behavior represented

- Transaction No. is assigned on save and cannot be entered or changed.
- Customer and Employee selectors contain only active/eligible records; the server rechecks them.
- Status and Stamp are system-managed and shown only to Admin/Superadmin.
- Admin/Superadmin can filter inactive records and restore them; Users see active rows only.
- Sale Detail access and each add/edit/delete action use their own rights.
- Unit price comes from active Price History effective on or before the Sale Date and is read-only in the client.
- A missing eligible price blocks the line save; future prices are never substituted.

## Evidence and outstanding acceptance

- Requirements cross-checked against GitHub issue #101 and Student Guide §3.6.
- Existing Developer task branches provide the current Sales list/header and Sale Detail interaction contracts; the detail link is gated by `view_sale_detail` or an eligible detail action.
- The PNG and shared-file page were verified in a fresh Figma browser tab. The Team Starter cap is three pages per file; no additional collaborative file or plan change was made.
- This branch is published for Elish's owner review. Design acceptance and any Figma-specific sign-off remain outstanding; the PNG is a design artifact, not a built-screen usability test.
