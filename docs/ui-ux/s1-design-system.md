# S1-UIX-01 — Design system

Use the theme in `tailwind.config.ts` and `app/globals.css` for all ERP modules. Navy identifies navigation and headings, teal identifies primary actions and focus, and bronze is an accent. Cloud is the page background, surface is the card and table background, and ink, muted and line are the text and border tokens. Use the success, warning and error colors alongside a text label, never as the only status indicator.

Use the sans-serif stack (Aptos, Segoe UI, Helvetica Neue) for controls, copy and data. Use the display stack (Georgia, Times New Roman) for page headings.

- **Forms:** Give every input a visible label; keep errors next to the relevant fields and present submission feedback without losing the user's input.
- **Lists:** Keep the record identifier first. Put status and stamp after the record fields for managers. Group row actions in one column; an inactive row offers Restore instead of Edit or Delete.
- **Navigation:** Organize available modules separately from Administration. On narrow screens, allow tables to scroll within the panel and keep page-level controls in reading order.
- **Rights:** Each module can be opened read-only. Manage action permissions separately, and reflect unavailable actions in the screen without relying on the UI to enforce access.
