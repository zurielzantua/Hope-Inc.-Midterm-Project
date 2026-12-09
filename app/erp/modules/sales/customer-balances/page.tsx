import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../erp-shell';
import { loadCustomerBalancesPage } from '@/lib/customer-balances';
import { isOverpaid, PAYMENTS_MANAGER_ONLY_NOTE } from '@/lib/payments';
import { formatSalesAmount } from '@/lib/sales-format';
import { customerBalanceDependencies } from '@/lib/customer-balances-server';
import { EmptyState, PageHeader, RowHeader, StatusBadge, Table, Td, Th, THead, rowClass } from '@/app/ui';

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
      <PageHeader title="Customer Balances" description="Sales totals minus recorded active receipts."
        breadcrumbs={[{ label: 'Sales', href: '/erp/modules/sales' }, { label: 'Customer Balances' }]} />
        <p role="note" className="text-sm text-muted">{PAYMENTS_MANAGER_ONLY_NOTE}</p>
        {result.balances.length === 0 ? (
          <EmptyState title="No Customer balances to display" />
        ) : (
            <Table label="Customer balances" minWidth="32rem">
              <THead>
                <tr>
                  <Th>Customer</Th>
                  <Th numeric>Sales Total</Th>
                  <Th numeric>Payments</Th>
                  <Th numeric>Balance</Th>
                </tr>
              </THead>
              <tbody>
                {result.balances.map((row) => <tr key={row.customerNo} className={rowClass()}>
                  <RowHeader>{row.customerNo}{row.customerName ? ` · ${row.customerName}` : ''}</RowHeader>
                  <Td numeric>{formatSalesAmount(row.salesTotal) ?? 'Unavailable'}</Td>
                  <Td numeric>{formatSalesAmount(row.paymentsTotal) ?? '—'}</Td>
                  <Td numeric>
                    {formatSalesAmount(row.balance) ?? 'Unavailable'}
                    {isOverpaid(row.balance) && <span className="ml-2"><StatusBadge status="Overpaid" tone="danger" /></span>}
                  </Td>
                </tr>)}
              </tbody>
            </Table>
        )}
    </ErpShell>
  );
}
