import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../erp-shell';
import { loadNewSalePage } from '@/lib/sales';
import { salesDateToday } from '@/lib/sales-search';
import { salesDependencies } from '@/lib/sales-server';
import { SaleHeaderForm } from '../sale-header-form';

export const dynamic = 'force-dynamic';

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Sales is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function NewSalePage() {
  const result = await loadNewSalePage(salesDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;

  return (
    <ErpShell role={result.access.role} modules={result.access.modules} currentPath="/erp/modules/sales">
      <SaleHeaderForm customers={result.customers} employees={result.employees} defaultSalesDate={salesDateToday()} />
    </ErpShell>
  );
}
