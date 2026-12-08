import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../../erp-shell';
import { RecordStatusTabs } from '../../../../record-status-tabs';
import { loadSalesDetailPage } from '@/lib/sales-details';
import { salesDetailDependencies } from '@/lib/sales-details-server';
import { SaleDetailForm } from '../../sale-detail-form';
import { SaleDetailStatusAction } from '../../sale-detail-status-action';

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
      <Link href="/erp/modules/sales" className="text-sm font-medium text-teal underline">← Sales</Link>
      <section className="mt-4 rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal">Sales / Sale Details</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Sale Details — {sale.transactionNo}</h1>
            <p className="mt-2 text-sm text-muted">
              {sale.salesDate || '—'} · {sale.customerNo || '—'}{sale.customerName ? ` — ${sale.customerName}` : ''}
            </p>
            <p className="mt-1 text-sm text-muted">
              Employee: {sale.employeeNo || '—'}{sale.employeeName ? ` — ${sale.employeeName}` : ''}
            </p>
            {sale.recordStatus === 'inactive' && <p className="mt-1 text-sm text-muted">This Sale is inactive. Its line items cannot be changed.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {manager && <Link href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/payments`} className="button-secondary">Payments</Link>}
            <div className="rounded-md bg-cloud px-4 py-3 text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Sale Total</p>
            <p className="mt-1 font-semibold text-navy">{money(sale.totalAmount) ?? 'Price unavailable'}</p>
            {sale.unpricedLineCount > 0 && <p className="mt-1 text-xs text-muted">{sale.unpricedLineCount} active line(s) have no eligible price.</p>}
            </div>
          </div>
        </header>

        {canAdd && <div className="mt-5"><SaleDetailForm transactionNo={sale.transactionNo} products={products} mode="add" /></div>}
        {!canView && canAdd && <p className="mt-4 text-sm text-muted">Existing line items are hidden because you do not have View Sale Detail access.</p>}

        {canView && manager && counts && (
          <RecordStatusTabs basePath={basePath} current={status} counts={counts} search="" label="Sale Detail record status" />
        )}

        {canView && (details.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No Sale Detail lines to display.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
              <caption className="sr-only">Sale Detail lines for {sale.transactionNo}</caption>
              <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Product</th>
                  <th scope="col" className="px-4 py-3">Quantity</th>
                  <th scope="col" className="px-4 py-3">Unit Price</th>
                  <th scope="col" className="px-4 py-3">Line Total</th>
                  {manager && <th scope="col" className="px-4 py-3">Status</th>}
                  {manager && <th scope="col" className="px-4 py-3">Stamp</th>}
                  {(canEdit || canDelete || manager) && <th scope="col" className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {details.map((detail) => {
                  const inactive = detail.recordStatus === 'inactive';
                  return <tr key={detail.productCode} className={`border-t border-line ${inactive ? 'bg-cloud text-muted' : 'bg-surface text-ink'}`}>
                    <th scope="row" className="px-4 py-3 font-semibold">{detail.productCode}{detail.description ? ` · ${detail.description}` : ''}</th>
                    <td className="whitespace-nowrap px-4 py-3">{detail.quantity ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{money(detail.unitPrice) ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{money(detail.lineTotal) ?? '—'}</td>
                    {manager && <td className="whitespace-nowrap px-4 py-3">{inactive ? 'Inactive' : 'Active'}</td>}
                    {manager && <td className="px-4 py-3">{detail.stamp || '—'}</td>}
                    {(canEdit || canDelete || manager) && <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-3">
                        {!inactive && canEdit && <Link href={`${basePath}/${encodeURIComponent(detail.productCode)}`} className="font-medium text-teal underline">Edit</Link>}
                        {(inactive ? manager : canDelete) && <SaleDetailStatusAction transactionNo={sale.transactionNo} productCode={detail.productCode} isDeleted={inactive} />}
                      </div>
                    </td>}
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        ))}
      </section>
    </ErpShell>
  );
}
