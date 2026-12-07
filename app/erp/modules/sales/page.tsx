import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../erp-shell';
import { RecordStatusTabs } from '../../record-status-tabs';
import { PAYMENTS_MANAGER_ONLY_NOTE } from '@/lib/payments';
import { loadSalesList } from '@/lib/sales';
import { salesDependencies } from '@/lib/sales-server';
import { SaleStatusAction } from './sale-status-action';

export const dynamic = 'force-dynamic';

type SalesPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Sales is temporarily unavailable. Refresh or contact an administrator.</p></main>;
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
  const notice = params.notice === 'created' ? 'Sale created. Its transaction number is shown in the list.'
    : params.notice === 'updated' ? 'Sale updated successfully.'
    : params.notice === 'deleted' ? 'Sale moved to Inactive.'
    : params.notice === 'restored' ? 'Sale restored.' : null;

  return (
    <ErpShell role={role} modules={modules} currentPath="/erp/modules/sales">
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · SALES</p>
      </header>

      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal">Sales Management</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Sales</h1>
            <p className="mt-2 text-sm text-muted">Search transactions and review totals from active sale lines.</p>
          </div>
          {canAddSale && <Link href="/erp/modules/sales/new" className="button-primary">New Sale</Link>}
        </div>

        {!canManagePayments && (
          <p role="note" className="mt-4 rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">{PAYMENTS_MANAGER_ONLY_NOTE}</p>
        )}
        {notice && <p role="status" className="mt-4 rounded-md border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-ink">{notice}</p>}

        {result.kind === 'invalid' ? (
          <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">{result.message}</p>
        ) : (
          <>
            {isManager && result.counts && (
              <RecordStatusTabs basePath="/erp/modules/sales" current={result.filters.status}
                counts={result.counts} search={result.filters.search} label="Sales record status" />
            )}
            <form action="/erp/modules/sales" method="get"
              className="mt-5 grid gap-3 rounded-md border border-line bg-cloud p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <div>
                <label htmlFor="sales-search" className="mb-1 block text-sm font-medium text-ink">Search Sales</label>
                <input id="sales-search" name="q" type="search" maxLength={100}
                  defaultValue={result.filters.search} placeholder="Transaction No., customer or salesperson (code or name)" className="form-input" />
              </div>
              {isManager && <input type="hidden" name="status" value={result.filters.status} />}
              <div className="flex items-center gap-3">
                <button type="submit" className="min-h-11 rounded-md bg-teal px-4 text-sm font-semibold text-white hover:bg-teal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze">Search</button>
                <Link href="/erp/modules/sales" className="text-sm font-medium text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Clear</Link>
              </div>
            </form>

            {result.sales.length === 0 ? (
              <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">
                {result.filters.search ? 'No Sales match this search.' : 'No Sales to display.'}
              </p>
            ) : (
              <div className="mt-5 overflow-x-auto rounded-md border border-line">
                <table className={`w-full ${canChangeSaleStatus ? 'min-w-[80rem]' : canManagePayments ? 'min-w-[72rem]' : canOpenDetails ? 'min-w-[64rem]' : canEditSale ? 'min-w-[56rem]' : 'min-w-[48rem]'} border-collapse text-left text-sm`}>
                  <caption className="sr-only">Sales transactions and calculated totals</caption>
                  <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Transaction No.</th>
                      <th scope="col" className="px-4 py-3">Sales Date</th>
                      <th scope="col" className="px-4 py-3">Customer</th>
                      <th scope="col" className="px-4 py-3">Salesperson</th>
                      <th scope="col" className="px-4 py-3">Total</th>
                      {canOpenDetails && <th scope="col" className="px-4 py-3">Sale Detail</th>}
                      {canManagePayments && <th scope="col" className="px-4 py-3">Payments</th>}
                      {canEditSale && <th scope="col" className="px-4 py-3">Edit</th>}
                      {isManager && <th scope="col" className="px-4 py-3">Record Status</th>}
                      {isManager && <th scope="col" className="px-4 py-3">Stamp</th>}
                      {canChangeSaleStatus && <th scope="col" className="px-4 py-3">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {result.sales.map((sale) => (
                      <tr key={sale.transactionNo} className={`border-t border-line ${sale.recordStatus === 'inactive' ? 'bg-cloud text-muted' : 'bg-surface text-ink'}`}>
                        <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold">{sale.transactionNo}</th>
                        <td className="whitespace-nowrap px-4 py-3">{sale.salesDate || '—'}</td>
                        <td className="px-4 py-3">{sale.customerNo || '—'}{sale.customerName ? ` · ${sale.customerName}` : ''}</td>
                        <td className="px-4 py-3">{sale.employeeNo || '—'}{sale.employeeName ? ` · ${sale.employeeName}` : ''}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {sale.totalAmount === null ? <span title="At least one active line has no eligible price">Price unavailable</span> : sale.totalAmount}
                        </td>
                        {canOpenDetails && <td className="whitespace-nowrap px-4 py-3">
                          <Link href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/details`}
                            className="font-medium text-teal underline">{canViewDetails ? 'View Details' : 'Add Details'}</Link>
                        </td>}
                        {canManagePayments && <td className="whitespace-nowrap px-4 py-3">
                          <Link href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/payments`}
                            className="font-medium text-teal underline">View Payments</Link>
                        </td>}
                        {canEditSale && <td className="whitespace-nowrap px-4 py-3">
                          {sale.recordStatus !== 'inactive' && <Link
                            href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/edit`}
                            className="font-medium text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">
                            Edit
                          </Link>}
                        </td>}
                        {isManager && <td className="whitespace-nowrap px-4 py-3">{sale.recordStatus === 'inactive' ? 'Inactive' : 'Active'}</td>}
                        {isManager && <td className="px-4 py-3">{sale.stamp || '—'}</td>}
                        {canChangeSaleStatus && <td className="whitespace-nowrap px-4 py-3">
                          <SaleStatusAction transactionNo={sale.transactionNo} isDeleted={sale.recordStatus === 'inactive'}
                            canDelete={canDeleteSale} canRestore={isManager} />
                        </td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </ErpShell>
  );
}
