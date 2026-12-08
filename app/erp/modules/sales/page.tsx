import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Plus } from '@phosphor-icons/react/dist/ssr';
import { EmptyState, LinkButton, Notice, PageHeader, RowHeader, StatusBadge, Table, Td, Th, THead, Toolbar, formatDate, rowClass } from '@/app/ui';
import { ErpShell } from '../../erp-shell';
import { ListSearch } from '../../list-search';
import { RecordStatusTabs } from '../../record-status-tabs';
import { PAYMENTS_MANAGER_ONLY_NOTE } from '@/lib/payments';
import { loadSalesList } from '@/lib/sales';
import { formatSalesAmount } from '@/lib/sales-format';
import { salesDependencies } from '@/lib/sales-server';
import { SaleStatusAction } from './sale-status-action';

export const dynamic = 'force-dynamic';

const LIST_PATH = '/erp/modules/sales';

type SalesPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function Unavailable() {
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink">
      <section role="alert" className="mx-auto max-w-xl rounded-panel border border-danger/30 bg-surface p-6 shadow-panel">
        <h1 className="text-title text-ink">Sales is unavailable</h1>
        <p className="mt-2 text-sm text-muted">Sales is temporarily unavailable. Refresh or contact an administrator.</p>
        <Link href="/erp" className="button-link mt-4">Return to the overview</Link>
      </section>
    </main>
  );
}

/** "C0001 · Acme" on one line: the code in muted tabular numerals, then the name. */
function CodeName({ code, name }: { code: string | null; name: string | null }) {
  if (!code && !name) return <>—</>;
  return (
    <span className="whitespace-nowrap">
      {code && <span className="tabular-nums text-muted">{code}</span>}
      {code && name && <span aria-hidden="true" className="text-muted"> · </span>}
      {name && <span className="text-ink">{name}</span>}
    </span>
  );
}

export default async function SalesPage({ searchParams }: SalesPageProps) {
  const params = await searchParams;
  const result = await loadSalesList({ search: params.q, status: params.status }, salesDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;
  if (!('access' in result)) return <Unavailable />;

  const { role, modules, rights } = result.access;
  const isManager = role === 'admin' || role === 'superadmin';
  const canAddSale = rights.includes('add_sale');
  const canViewDetails = rights.includes('view_sale_detail');
  const canAddDetails = rights.includes('add_sale_detail');
  const canOpenDetails = canViewDetails || canAddDetails;
  const canManagePayments = isManager;
  const canDeleteSale = rights.includes('delete_sale');
  const canChangeSaleStatus = canDeleteSale || isManager;
  const canEditSale = rights.includes('edit_sale');
  // Fig. 23: one trailing Actions column (Details / Payments / Edit / Delete or Restore).
  const hasRowActions = canOpenDetails || canManagePayments || canEditSale || canChangeSaleStatus;
  const notice = params.notice === 'created' ? 'Sale created. Its transaction number is shown in the list.'
    : params.notice === 'updated' ? 'Sale updated successfully.'
    : params.notice === 'deleted' ? 'Sale moved to Inactive.'
    : params.notice === 'restored' ? 'Sale restored.' : null;
  // "Clear search" keeps the manager's current status tab.
  const clearSearchHref = result.kind === 'ok' && isManager ? `${LIST_PATH}?status=${result.filters.status}` : LIST_PATH;

  return (
    <ErpShell role={role} modules={modules} currentPath={LIST_PATH}>
      <PageHeader
        title="Sales"
        description="Search transactions by transaction no., customer or employee. Totals are the sum of each sale's active lines."
        actions={<>
          {canManagePayments && <LinkButton href="/erp/modules/sales/customer-balances" variant="secondary">Customer Balances</LinkButton>}
          {canAddSale && <LinkButton href="/erp/modules/sales/new" icon={<Plus size={16} aria-hidden="true" />}>New Sale</LinkButton>}
        </>}
      >
        {notice && <Notice tone="success">{notice}</Notice>}
        {!canManagePayments && (
          <p role="note" className="rounded-panel border border-line bg-surface px-4 py-3 text-sm text-muted">{PAYMENTS_MANAGER_ONLY_NOTE}</p>
        )}
      </PageHeader>

      {result.kind === 'invalid' ? (
        <Notice tone="error">{result.message}</Notice>
      ) : (
        <section aria-label="Sales list" className="space-y-4">
          <Toolbar>
            {/* Shared search-as-you-type box (guide Fig. 9, callout 2); ?status= is kept, filtering stays server-side. */}
            <ListSearch param="q" id="sales-search" label="Search sales"
              placeholder="Transaction no., customer or employee" defaultValue={result.filters.search} />
            {isManager && result.counts && (
              <RecordStatusTabs basePath="/erp/modules/sales" current={result.filters.status}
                counts={result.counts} search={result.filters.search} label="Sales record status" />
            )}
          </Toolbar>
          {!isManager && <p className="text-meta text-muted">Only active sales are shown.</p>}

          {result.sales.length === 0 ? (
            result.filters.search ? (
              <EmptyState
                kind="no-results"
                title={`No sales match "${result.filters.search}"`}
                description="Check the spelling, or search by transaction no., customer or employee."
                action={<LinkButton href={clearSearchHref} variant="secondary">Clear search</LinkButton>}
              />
            ) : isManager && result.filters.status === 'inactive' ? (
              <EmptyState title="No inactive sales" description="Deleted sales appear here and can be restored." />
            ) : (
              <EmptyState
                title="No sales to display"
                description={canAddSale ? 'Create a sale, then add its line items.' : 'Sales recorded by your team will appear here.'}
                action={canAddSale && <LinkButton href="/erp/modules/sales/new" icon={<Plus size={16} aria-hidden="true" />}>New Sale</LinkButton>}
              />
            )
          ) : (
            <Table label="Sales transactions" caption="Sales transactions and calculated totals" minWidth={isManager ? '66rem' : '52rem'}>
              <THead>
                <tr>
                  <Th>Transaction No.</Th>
                  <Th>Sales Date</Th>
                  <Th>Customer</Th>
                  <Th>Employee</Th>
                  <Th numeric>Total</Th>
                  {isManager && <Th>Status</Th>}
                  {isManager && <Th>Stamp</Th>}
                  {hasRowActions && <Th>Actions</Th>}
                </tr>
              </THead>
              <tbody>
                {result.sales.map((sale) => {
                  const inactive = sale.recordStatus === 'inactive';
                  const encoded = encodeURIComponent(sale.transactionNo);
                  return (
                    <tr key={sale.transactionNo} className={rowClass(inactive)}>
                      <RowHeader>{sale.transactionNo}</RowHeader>
                      <Td className="whitespace-nowrap tabular-nums">{formatDate(sale.salesDate)}</Td>
                      <Td><CodeName code={sale.customerNo} name={sale.customerName} /></Td>
                      <Td><CodeName code={sale.employeeNo} name={sale.employeeName} /></Td>
                      <Td numeric className="font-medium">
                        {sale.totalAmount === null
                          ? <span title="At least one active line has no eligible price" className="font-normal text-warning">Price unavailable</span>
                          : formatSalesAmount(sale.totalAmount)}
                      </Td>
                      {isManager && <Td><StatusBadge status={inactive ? 'Inactive' : 'Active'} /></Td>}
                      {isManager && <Td muted className="min-w-[10rem] [overflow-wrap:anywhere]">{sale.stamp || '—'}</Td>}
                      {hasRowActions && <Td className="min-w-[9rem] whitespace-nowrap">
                        <div className="grid w-max grid-cols-[auto_auto] items-start gap-x-2">
                          {canOpenDetails && <LinkButton variant="link" href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/details`}
                            aria-label={`${canViewDetails ? 'Details' : 'Add Details'} for sale ${sale.transactionNo}`}>
                            {canViewDetails ? 'Details' : 'Add Details'}
                          </LinkButton>}
                          {canManagePayments && <LinkButton variant="link" href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/payments`}
                            aria-label={`Payments for sale ${sale.transactionNo}`}>
                            Payments
                          </LinkButton>}
                          {canEditSale && sale.recordStatus !== 'inactive' && <LinkButton variant="link" href={`/erp/modules/sales/${encoded}/edit`}
                            aria-label={`Edit sale ${sale.transactionNo}`}>
                            Edit
                          </LinkButton>}
                          {canChangeSaleStatus && <SaleStatusAction transactionNo={sale.transactionNo} isDeleted={inactive}
                            canDelete={canDeleteSale} canRestore={isManager} />}
                        </div>
                      </Td>}
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </section>
      )}
    </ErpShell>
  );
}
