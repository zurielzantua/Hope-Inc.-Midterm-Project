import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../erp-shell';
import { loadCustomerBalancesPage } from '@/lib/customer-balances';
import { isOverpaid, PAYMENTS_MANAGER_ONLY_NOTE } from '@/lib/payments';
import { formatSalesAmount } from '@/lib/sales-format';
import { customerBalanceDependencies } from '@/lib/customer-balances-server';

export const dynamic = 'force-dynamic';

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Customer balances are temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function CustomerBalancesPage() {
  const result = await loadCustomerBalancesPage(customerBalanceDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (result.kind !== 'ok') return <Unavailable />;

  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/sales">
      <Link href="/erp/modules/sales" className="text-sm font-medium text-teal underline">← Sales</Link>
      <section className="mt-4 rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal">Sales / Customer Balances</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Customer Balances</h1>
          <p className="mt-2 text-sm text-muted">Sales totals minus recorded active receipts, using the database balance query.</p>
        </header>
        <p role="note" className="mt-4 rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">{PAYMENTS_MANAGER_ONLY_NOTE}</p>
        {result.balances.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No Customer balances to display.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
              <caption className="sr-only">Customer balances</caption>
              <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">Customer</th>
                  <th scope="col" className="px-4 py-3">Sales Total</th>
                  <th scope="col" className="px-4 py-3">Payments</th>
                  <th scope="col" className="px-4 py-3">Balance</th>
                </tr>
              </thead>
              <tbody>
                {result.balances.map((row) => <tr key={row.customerNo} className="border-t border-line bg-surface text-ink">
                  <th scope="row" className="px-4 py-3 font-semibold">{row.customerNo}{row.customerName ? ` · ${row.customerName}` : ''}</th>
                  <td className="whitespace-nowrap px-4 py-3">{formatSalesAmount(row.salesTotal) ?? 'Unavailable'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatSalesAmount(row.paymentsTotal) ?? '—'}</td>
                  <td className={`whitespace-nowrap px-4 py-3 ${isOverpaid(row.balance) ? 'font-semibold text-error' : ''}`}>
                    {formatSalesAmount(row.balance) ?? 'Unavailable'}
                    {isOverpaid(row.balance) && <span className="ml-2 rounded-full border border-error/30 bg-error/10 px-2 py-0.5 text-xs font-semibold text-error">Overpaid</span>}
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ErpShell>
  );
}
