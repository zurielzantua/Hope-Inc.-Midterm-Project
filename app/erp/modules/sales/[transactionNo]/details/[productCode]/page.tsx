import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ErpShell } from '../../../../../erp-shell';
import { loadEditSalesDetailPage } from '@/lib/sales-details';
import { salesDetailDependencies } from '@/lib/sales-details-server';
import { SaleDetailForm } from '../../../sale-detail-form';

export const dynamic = 'force-dynamic';

type EditDetailsPageProps = { params: Promise<{ transactionNo: string; productCode: string }> };

function Unavailable() {
  return <main className="min-h-screen bg-cloud p-6 text-ink"><p role="alert" className="mx-auto max-w-xl rounded-md border border-error/30 bg-surface p-5">Sale Detail is temporarily unavailable. Refresh or contact an administrator.</p></main>;
}

export default async function EditSalesDetailPage({ params }: EditDetailsPageProps) {
  const { transactionNo, productCode } = await params;
  const result = await loadEditSalesDetailPage(transactionNo, productCode, salesDetailDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <Unavailable />;

  const { access, sale, detail, products } = result.data;
  const options = products.some((product) => product.productCode === detail.productCode)
    ? products
    : [{ productCode: detail.productCode, description: detail.description, unit: null, unitPrice: null }, ...products];

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/sales">
      <Link href={`/erp/modules/sales/${encodeURIComponent(sale.transactionNo)}/details`} className="text-sm font-medium text-primary underline">← Sale Detail</Link>
      <div className="mt-4">
        <SaleDetailForm transactionNo={sale.transactionNo} products={options} mode="edit"
          oldProductCode={detail.productCode} initialProductCode={detail.productCode} initialQuantity={detail.quantity ?? ''} />
      </div>
      {detail.unitPrice === null && <p role="alert" className="mt-3 text-sm text-error">This Product has no active price effective on the Sales Date. Select a priced Product before saving.</p>}
    </ErpShell>
  );
}
