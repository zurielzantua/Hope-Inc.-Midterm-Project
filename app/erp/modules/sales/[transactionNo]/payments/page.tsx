import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../../erp-shell';
import { isOverpaid, loadPaymentsPage, PAYMENTS_MANAGER_ONLY_NOTE } from '@/lib/payments';
import { paymentDependencies } from '@/lib/payments-server';
import { PaymentForm } from '../../payment-form';
import { PaymentStatusAction } from '../../payment-status-action';

export const dynamic = 'force-dynamic';

type PaymentsPageProps = {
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
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Payments are temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function PaymentsPage({ params, searchParams }: PaymentsPageProps) {
  const [{ transactionNo }, query] = await Promise.all([params, searchParams]);
  const result = await loadPaymentsPage(transactionNo, paymentDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind !== 'ok') return <Unavailable />;

  const { access, sale, payments } = result;
  const canRecord = sale.recordStatus === 'active' && sale.salesTotal !== null && sale.balance !== null;
  const overpaid = isOverpaid(sale.balance);
  const notice = query.notice === 'recorded' ? 'Payment recorded and balance refreshed.' : null;
  const detailsPath = `/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/details`;

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/sales">
      <Link href="/erp/modules/sales" className="text-sm font-medium text-teal underline">← Sales</Link>
      <section className="mt-4 rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal">Sales / Payments</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">{sale.transactionNo}</h1>
            <p className="mt-2 text-sm text-muted">{sale.customerNo || 'Customer unavailable'}{sale.customerName ? ` · ${sale.customerName}` : ''}</p>
            <p className="mt-1 text-sm text-muted">Sales Date: {sale.salesDate || '—'}</p>
            <Link href={detailsPath} className="mt-2 inline-block text-sm font-medium text-teal underline">Sale Details</Link>
          </div>
          <dl className="grid min-w-64 gap-2 rounded-md bg-cloud p-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Sale Total</dt><dd className="mt-1 font-semibold text-navy">{money(sale.salesTotal) ?? 'Unavailable'}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Payments</dt><dd className="mt-1 font-semibold text-navy">{money(sale.paymentsTotal) ?? 'Unavailable'}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Balance</dt><dd className={`mt-1 font-semibold ${overpaid ? 'text-error' : 'text-navy'}`}>{money(sale.balance) ?? 'Unavailable'}{overpaid && <span className="ml-2 rounded-full border border-error/30 bg-error/10 px-2 py-0.5 text-xs font-semibold text-error">Overpaid</span>}</dd></div>
          </dl>
        </header>

        <p role="note" className="mt-4 rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">{PAYMENTS_MANAGER_ONLY_NOTE}</p>
        {overpaid && <p role="alert" className="mt-4 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">Overpaid: active Payments exceed the Sale total by {money(String(-Number(sale.balance)))}. Check the receipts or delete the extra Payment.</p>}
        {notice && <p role="status" className="mt-4 rounded-md border border-teal/20 bg-teal/5 px-4 py-3 text-sm text-ink">{notice}</p>}
        {sale.recordStatus === 'inactive' && <p className="mt-4 text-sm text-muted">This Sale is inactive; new Payments cannot be recorded.</p>}
        {sale.recordStatus === 'active' && sale.salesTotal === null && <p role="alert" className="mt-4 text-sm text-error">A Payment cannot be recorded while one or more Sale lines lack an eligible price.</p>}
        {canRecord && <div className="mt-5"><PaymentForm transactionNo={sale.transactionNo} salesDate={sale.salesDate} /></div>}

        {payments.length === 0 ? (
          <p className="mt-5 rounded-md border border-line bg-cloud px-4 py-5 text-sm text-muted">No Payments recorded for this Sale.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <caption className="sr-only">Payments for {sale.transactionNo}</caption>
              <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">OR No.</th>
                  <th scope="col" className="px-4 py-3">Payment Date</th>
                  <th scope="col" className="px-4 py-3">Amount</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Stamp</th>
                  <th scope="col" className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => <tr key={payment.receiptNo} className={`border-t border-line ${payment.recordStatus === 'inactive' ? 'bg-cloud text-muted' : 'bg-surface text-ink'}`}>
                  <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold">{payment.receiptNo}</th>
                  <td className="whitespace-nowrap px-4 py-3">{payment.paymentDate || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{money(payment.amount) ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{payment.recordStatus === 'inactive' ? 'Inactive' : 'Active'}</td>
                  <td className="px-4 py-3">{payment.stamp || '—'}</td>
                  <td className="px-4 py-3">
                    {payment.recordStatus === 'inactive' && sale.recordStatus === 'inactive'
                      ? <span className="text-xs text-muted">Restore Sale first</span>
                      : <PaymentStatusAction transactionNo={sale.transactionNo} receiptNo={payment.receiptNo}
                          isDeleted={payment.recordStatus === 'inactive'} />}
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
