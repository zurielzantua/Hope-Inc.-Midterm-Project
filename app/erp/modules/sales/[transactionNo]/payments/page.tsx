import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../../erp-shell';
import { isOverpaid, loadPaymentsPage, PAYMENTS_MANAGER_ONLY_NOTE } from '@/lib/payments';
import { paymentDependencies } from '@/lib/payments-server';
import { PaymentForm } from '../../payment-form';
import { PaymentStatusAction } from '../../payment-status-action';
import { EmptyState, LinkButton, Notice, PageHeader, Panel, RowHeader, StatusBadge, Table, Td, Th, THead, rowClass } from '@/app/ui';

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
      <PageHeader title={`Payments · ${sale.transactionNo}`}
        description={`${sale.customerNo || 'Customer unavailable'}${sale.customerName ? ` · ${sale.customerName}` : ''} · Sales Date: ${sale.salesDate || '—'}`}
        breadcrumbs={[{ label: 'Sales', href: '/erp/modules/sales' }, { label: 'Payments' }]}
        actions={<LinkButton variant="secondary" href={detailsPath}>Sale Details</LinkButton>}>
        {notice && <Notice tone="success">{notice}</Notice>}
      </PageHeader>
      <Panel aria-label="Payment summary">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt className="text-meta text-muted">Sale Total</dt><dd className="text-section tabular-nums">{money(sale.salesTotal) ?? 'Unavailable'}</dd></div>
          <div><dt className="text-meta text-muted">Paid</dt><dd className="text-section tabular-nums">{money(sale.paymentsTotal) ?? 'Unavailable'}</dd></div>
          <div><dt className="text-meta text-muted">Balance</dt><dd className="flex flex-wrap items-center gap-2 text-section tabular-nums">{money(sale.balance) ?? 'Unavailable'}{overpaid && <StatusBadge status="Overpaid" tone="danger" />}</dd></div>
        </dl>
      </Panel>
        <p role="note" className="text-sm text-muted">{PAYMENTS_MANAGER_ONLY_NOTE}</p>
        {overpaid && <Notice tone="warning">Overpaid: active Payments exceed the Sale total by {money(String(-Number(sale.balance)))}. Check the receipts or delete the extra Payment.</Notice>}
        {sale.recordStatus === 'inactive' && <p className="mt-4 text-sm text-muted">This Sale is inactive; new Payments cannot be recorded.</p>}
        {sale.recordStatus === 'active' && sale.salesTotal === null && <p role="alert" className="mt-4 text-sm text-error">A Payment cannot be recorded while one or more Sale lines lack an eligible price.</p>}
        {canRecord && <div className="mt-5"><PaymentForm transactionNo={sale.transactionNo} salesDate={sale.salesDate} /></div>}

        {payments.length === 0 ? (
          <EmptyState title="No Payments recorded for this Sale" />
        ) : (
            <Table label={`Payments for ${sale.transactionNo}`} minWidth="40rem">
              <THead>
                <tr>
                  <Th>OR No.</Th>
                  <Th>Payment Date</Th>
                  <Th numeric>Amount</Th>
                  <Th>Status</Th>
                  <Th>Stamp</Th>
                  <Th>Actions</Th>
                </tr>
              </THead>
              <tbody>
                {payments.map((payment) => <tr key={payment.receiptNo} className={rowClass(payment.recordStatus === 'inactive')}>
                  <RowHeader>{payment.receiptNo}</RowHeader>
                  <Td className="whitespace-nowrap">{payment.paymentDate || '—'}</Td>
                  <Td numeric>{money(payment.amount) ?? '—'}</Td>
                  <Td><StatusBadge status={payment.recordStatus === 'inactive' ? 'Inactive' : 'Active'} /></Td>
                  <Td muted>{payment.stamp || '—'}</Td>
                  <Td>
                    {payment.recordStatus === 'inactive' && sale.recordStatus === 'inactive'
                      ? <span className="text-xs text-muted">Restore Sale first</span>
                      : <PaymentStatusAction transactionNo={sale.transactionNo} receiptNo={payment.receiptNo}
                          isDeleted={payment.recordStatus === 'inactive'} />}
                  </Td>
                </tr>)}
              </tbody>
            </Table>
        )}
    </ErpShell>
  );
}
