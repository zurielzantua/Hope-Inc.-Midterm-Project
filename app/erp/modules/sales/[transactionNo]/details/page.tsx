import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../../erp-shell';
import { RecordStatusTabs } from '../../../../record-status-tabs';
import { loadSalesDetailPage } from '@/lib/sales-details';
import { salesDetailDependencies } from '@/lib/sales-details-server';
import { SaleDetailForm } from '../../sale-detail-form';
import { SaleDetailStatusAction } from '../../sale-detail-status-action';
import { EmptyState, LinkButton, Notice, PageHeader, Panel, RowActions, RowHeader, StatusBadge, Table, Td, Th, THead, rowClass } from '@/app/ui';

export const dynamic = 'force-dynamic';

type DetailsPageProps = {
  params: Promise<{ transactionNo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const moneyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function money(value: string | null) {
  if (value === null) return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? moneyFormat.format(amount) : value;
}

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Sale Details are temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function SalesDetailsPage({ params, searchParams }: DetailsPageProps) {
  const { transactionNo } = await params;
  const query = await searchParams;
  const result = await loadSalesDetailPage(transactionNo, salesDetailDependencies(), { status: query.status });
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;

  const { access, sale, details, products, status, counts } = result.data;
  const manager = access.role !== 'user';
  const canView = access.rights.includes('view_sale_detail');
  const canAdd = access.rights.includes('add_sale_detail') && sale.recordStatus !== 'inactive';
  const canEdit = access.rights.includes('edit_sale_detail') && sale.recordStatus !== 'inactive';
  const canDelete = access.rights.includes('delete_sale_detail');
  const basePath = `/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/details`;

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/sales">
      <PageHeader title={`Sale Details — ${sale.transactionNo}`}
        breadcrumbs={[{ label: 'Sales', href: '/erp/modules/sales' }, { label: 'Sale Details' }]}
        actions={manager && <LinkButton variant="secondary" href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/payments`}>Payments</LinkButton>} />
      <Panel aria-label="Transaction summary">
        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div><dt className="text-muted">Sales Date</dt><dd>{sale.salesDate || '—'}</dd></div>
          <div><dt className="text-muted">Customer</dt><dd>{sale.customerNo || '—'}{sale.customerName ? ` · ${sale.customerName}` : ''}</dd></div>
          <div><dt className="text-muted">Employee</dt><dd>{sale.employeeNo || '—'}{sale.employeeName ? ` · ${sale.employeeName}` : ''}</dd></div>
          <div><dt className="text-muted">Sale Total</dt><dd className="text-section tabular-nums">{money(sale.totalAmount) ?? 'Price unavailable'}</dd></div>
        </dl>
        {sale.recordStatus === 'inactive' && <Notice className="mt-3">This Sale is inactive. Its line items cannot be changed.</Notice>}
        {sale.unpricedLineCount > 0 && <Notice tone="warning" className="mt-3">{sale.unpricedLineCount} active line(s) have no eligible price.</Notice>}
      </Panel>

        {canAdd && <SaleDetailForm transactionNo={sale.transactionNo} products={products} mode="add" />}
        {!canView && canAdd && <p className="mt-4 text-sm text-muted">Existing line items are hidden because you do not have View Sale Detail access.</p>}

        {canView && manager && counts && (
          <RecordStatusTabs basePath={basePath} current={status} counts={counts} search="" label="Sale Detail record status" />
        )}

        {canView && (details.length === 0 ? (
          <EmptyState title="No Sale Detail lines to display" />
        ) : (
            <Table label={`Sale Detail lines for ${sale.transactionNo}`} minWidth="48rem">
              <THead>
                <tr>
                  <Th>Product</Th>
                  <Th numeric>Quantity</Th>
                  <Th numeric>Unit Price</Th>
                  <Th numeric>Line Total</Th>
                  {manager && <Th>Status</Th>}
                  {manager && <Th>Stamp</Th>}
                  {(canEdit || canDelete || manager) && <Th>Actions</Th>}
                </tr>
              </THead>
              <tbody>
                {details.map((detail) => {
                  const inactive = detail.recordStatus === 'inactive';
                  return <tr key={detail.productCode} className={rowClass(inactive)}>
                    <RowHeader>{detail.productCode}{detail.description ? ` · ${detail.description}` : ''}</RowHeader>
                    <Td numeric>{detail.quantity ?? '—'}</Td>
                    <Td numeric>{money(detail.unitPrice) ?? '—'}</Td>
                    <Td numeric>{money(detail.lineTotal) ?? '—'}</Td>
                    {manager && <Td><StatusBadge status={inactive ? 'Inactive' : 'Active'} /></Td>}
                    {manager && <Td muted>{detail.stamp || '—'}</Td>}
                    {(canEdit || canDelete || manager) && <Td>
                      <RowActions>
                        {!inactive && canEdit && <Link href={`${basePath}/${encodeURIComponent(detail.productCode)}`} className="button-link">Edit</Link>}
                        {(inactive ? manager : canDelete) && <SaleDetailStatusAction transactionNo={sale.transactionNo} productCode={detail.productCode} isDeleted={inactive} />}
                      </RowActions>
                    </Td>}
                  </tr>;
                })}
              </tbody>
            </Table>
        ))}
    </ErpShell>
  );
}
