# Component guide for module pages

How to apply the HOPE ERP design system (`DESIGN.md`) to a module page. **Customers** (`app/erp/modules/customer/`) is the reference: copy its structure.

## Ground rules

- UI only. Do not change loaders, rights checks, API calls, URL parameters or what the server sends to each role. Render exactly what you render today, just with the shared components.
- Keep every guide requirement: Active/Inactive/All tabs with counts and Status + Stamp columns for managers only, shaded inactive rows, Restore instead of Edit/Delete on inactive rows, "Delete" wording, `$` money, print rules.
- When a source-reading test breaks because markup moved, update the test to assert the **same behaviour** on the new markup (see `tests/s2-dev01-customer-list.test.mjs` and `tests/s2-dev03-customer-status.test.mjs`). Never weaken a permission assertion.
- Pages that a test imports with stubbed modules need a stub for every new import. The Customers test stubs `@/app/ui` and `@phosphor-icons/react/dist/ssr` with plain functions; copy that pattern.

## The shell

`ErpShell` (`app/erp/erp-shell.tsx`) keeps its props: `role`, `modules`, `currentPath`, `moduleLinksUnavailable`, `children`. It renders the sidebar (built only from `modules`/`role`), the header, the skip link and `<main id="main-content">` with 20–24px vertical rhythm (`space-y-5`). Do **not** add your own `<main>`, outer padding, max-width, the old navy "HOPE, INC. / ERP SYSTEM" banner, or an "XYZ module" eyebrow — the header already shows the page context.

## Imports

```tsx
// Server components (pages)
import { EmptyState, LinkButton, Notice, PageHeader, RowActions, RowHeader, StatusBadge,
  Table, Td, Th, THead, Toolbar, rowClass, formatMoney, formatDate } from '@/app/ui';
import { Plus } from '@phosphor-icons/react/dist/ssr';

// Client components: import the file directly to keep bundles small
import { ConfirmDialog } from '@/app/ui/confirm-dialog';
import { FormField } from '@/app/ui/form-field';
```

## Components

| Component | Use |
|---|---|
| `PageHeader` | `title` (one h1), `description`, `breadcrumbs` (nested pages), `actions` (the single primary action), children for a page-level `Notice`. |
| `Breadcrumbs` | Used by `PageHeader`; `[{ label: 'Customers', href: '/erp/modules/customer' }, { label: 'Edit C0001' }]`. |
| `Button`, `LinkButton`, `buttonClass()` | Variants `primary` · `secondary` · `tertiary` · `danger` · `link`. `pending` + `pendingLabel` on `Button`. Row actions use `variant="link"`. |
| `Notice` | `tone="success" | "error" | "warning" | "info"`; error → `role="alert"`, others → `role="status"`. `focusable` for an error summary that receives focus. |
| `EmptyState` | `kind="no-data"` (nothing yet, offer Add if allowed) or `kind="no-results"` (search/tab filtered everything, offer Clear search). |
| `Toolbar` | Wraps `LiveSearch`/`ListSearch` + `StatusTabs`/`RecordStatusTabs` (side by side ≥1024px, stacked below, hidden in print). |
| `Table`, `THead`, `Th`, `Td`, `RowHeader`, `rowClass()`, `RowActions` | Data tables. `Table label` names the scroll region and caption. `Th numeric`/`Td numeric` right-align with tabular numerals. `Td muted` for Stamp. `rowClass(isInactive)` shades inactive rows. |
| `StatusBadge` | `status="Active"` etc.; tone is derived (Active/Paid → success, Pending/Overpaid → warning, Blocked/Deleted → danger, Inactive/Separated → neutral) or set with `tone`. |
| `FormField` | Label + control + hint + inline error; the render prop gives the control `id`, `aria-describedby`, `aria-invalid`, `required`. |
| `FormActions` | Cancel (`cancelHref`) + submit (`submitLabel`, `pending` → "Saving…"). |
| `ConfirmDialog` | Native modal for Delete/Restore/Block. Mount only while confirming: `{confirming && <ConfirmDialog open … />}`. Focus starts on Cancel, Escape cancels, focus returns to the trigger. |
| `Panel` | White surface for form sections or detail blocks. |
| `formatMoney`, `formatNumber`, `formatDate`, `orDash` | Display formatting (`$1,234.50`, `1,234`, `Dec 8, 2026`, `—`). |

The search boxes (`app/erp/live-search.tsx`, `app/erp/list-search.tsx`) and status tabs (`app/erp/record-status-tabs.tsx`, `app/erp/status-tabs.tsx`) keep their props and URL logic; they no longer carry outer margins, so place them in a `Toolbar`.

## List page pattern (Customers)

```tsx
<ErpShell role={role} modules={modules} currentPath={LIST_PATH} moduleLinksUnavailable={result.kind === 'unavailable'}>
  <PageHeader
    title="Customer Management"
    description="Search by customer number, name, address, or payment terms."
    actions={canAdd && <LinkButton href="/erp/modules/customer/new" icon={<Plus size={16} aria-hidden="true" />}>Add Customer</LinkButton>}
  >
    {notice && <Notice tone="success">{notice}</Notice>}
  </PageHeader>

  {result.kind === 'unavailable' ? (
    <Notice tone="error" title="Customer records could not be loaded">Refresh the page or contact an administrator.</Notice>
  ) : (
    <section aria-label="Customer list" className="space-y-4">
      <Toolbar>
        <LiveSearch id="customer-search" label="Search customers" … />
        {isManager && result.counts && <StatusTabs … />}
      </Toolbar>
      {!isManager && <p className="text-meta text-muted">Only active customers are shown.</p>}

      {result.customers.length === 0 ? (
        result.filters.search
          ? <EmptyState kind="no-results" title={`No customers match "${result.filters.search}"`} description="…" action={<LinkButton href={clearSearchHref} variant="secondary">Clear search</LinkButton>} />
          : <EmptyState title="No customers to display" description="…" action={canAdd && <LinkButton …>Add Customer</LinkButton>} />
      ) : (
        <Table label="Customer records" minWidth={isManager ? '56rem' : '40rem'}>
          <THead>
            <tr>
              <Th>Customer No.</Th> … {isManager && <Th>Status</Th>} {isManager && <Th>Stamp</Th>}
              {(canEdit || canChangeStatus) && <Th>Actions</Th>}
            </tr>
          </THead>
          <tbody>
            {result.customers.map((customer) => (
              <tr key={customer.customerNo} className={rowClass(customer.status === 'inactive')}>
                <RowHeader>{customer.customerNo}</RowHeader>
                <Td>{customer.name || '—'}</Td>
                {isManager && <Td><StatusBadge status={customer.status === 'inactive' ? 'Inactive' : 'Active'} /></Td>}
                {isManager && <Td muted>{customer.stamp || '—'}</Td>}
                {(canEdit || canChangeStatus) && (
                  <Td className="whitespace-nowrap">
                    <RowActions>
                      {canEdit && customer.status !== 'inactive' && <LinkButton variant="link" href={…} aria-label={`Edit customer ${customer.customerNo}`}>Edit</LinkButton>}
                      {(customer.status === 'inactive' ? canRestore : canDelete) && <CustomerStatusAction … />}
                    </RowActions>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  )}
</ErpShell>
```

Money/quantity columns: `<Th numeric>Unit Price</Th>` and `<Td numeric>{formatMoney(row.price)}</Td>`.

## Row status action pattern

`customer-status-action.tsx`: the Delete/Restore link opens `ConfirmDialog`; nothing is sent until **Delete**/**Restore** is pressed; while saving the link reads "Saving…" and is disabled; a failure shows a `role="alert"` message under the link. Keep the existing API call, the `router.replace(...notice=...)` redirect, and the Delete wording.

```tsx
const [confirming, setConfirming] = useState(false);
const cancel = useCallback(() => setConfirming(false), []);
<button type="button" className="button-link text-danger …" onClick={() => { if (!saving) setConfirming(true); }}>Delete</button>
{confirming && <ConfirmDialog open title="Delete customer C0001?" message={DELETE_MESSAGE} confirmLabel="Delete" onConfirm={changeStatus} onCancel={cancel} />}
```

## Form page pattern

`customer-form.tsx` (client):

```tsx
<PageHeader title="Edit Customer" description="…" breadcrumbs={[{ label: 'Customers', href: LIST_PATH }, { label: 'Edit C0001' }]} />
<form onSubmit={submit} className="rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
  <h2 className="text-section text-ink">Customer information</h2>
  {error && <Notice tone="error" title="The customer was not saved" focusable>{error}</Notice>}  {/* focused after a failed submit */}
  <div className="mt-5 grid gap-4 sm:grid-cols-2">
    <FormField id="name" label="Customer Name" required hint="Up to 20 characters.">
      {(field) => <input {...field} name="name" maxLength={20} className="form-input" />}
    </FormField>
  </div>
  <FormActions cancelHref={LIST_PATH} submitLabel="Save Customer" pending={saving} />
</form>
```

Keep field names, validation attributes (`maxLength`, `pattern`, `required`) and the submit payload exactly as they are.

## Checklist before you commit a module

- [ ] `ErpShell` props unchanged; no extra `<main>`/banner/eyebrow.
- [ ] One `PageHeader` per page; breadcrumbs on nested pages.
- [ ] Tables via `Table`; numbers right-aligned with `numeric`; inactive rows `rowClass(true)` + Inactive badge; Status/Stamp/tabs still manager-only.
- [ ] Row actions as `button-link`, always visible; Delete/Restore/Block confirmed with `ConfirmDialog`.
- [ ] Empty data and no-results states use `EmptyState` with a next step.
- [ ] Success/error feedback via `Notice`; forms use `FormField` + `FormActions`.
- [ ] Icons from Phosphor, regular, 16/20px, `aria-hidden` beside text.
- [ ] Print: report/list chrome still `print:hidden`.
- [ ] `node --test tests/*.test.mjs`, `tsc --noEmit` and `next build` pass; check 390px and 1440px.
