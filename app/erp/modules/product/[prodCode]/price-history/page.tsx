import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Plus } from '@phosphor-icons/react/dist/ssr';
import { loadPriceHistoryPage, priceHistoryStatusView } from '@/lib/price-history';
import { priceHistoryDependencies, todayInManila } from '@/lib/price-history-server';
import { formatMoney } from '@/lib/money';
import { EmptyState, LinkButton, Notice, PageHeader, RowActions, RowHeader, StatusBadge, Table, Td, Th, THead, Toolbar, formatDate, rowClass } from '@/app/ui';
import { ErpShell } from '../../../../erp-shell';
import { StatusTabs } from '../../../../status-tabs';
import { PriceStatusAction } from '../../price-history/price-status-action';

export const dynamic = 'force-dynamic';

const LIST_PATH = '/erp/modules/product';

type PriceHistoryPageProps = {
  params: Promise<{ prodCode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function ErrorPage() {
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink">
      <section role="alert" className="mx-auto max-w-xl rounded-panel border border-danger/30 bg-surface p-6 shadow-panel">
        <h1 className="text-title text-ink">Price History is unavailable</h1>
        <p className="mt-2 text-sm text-muted">Price History is temporarily unavailable. Refresh or contact an administrator.</p>
        <Link href={LIST_PATH} className="button-link mt-4">Back to Product Management</Link>
      </section>
    </main>
  );
}

export default async function PriceHistoryPage({ params, searchParams }: PriceHistoryPageProps) {
  const [{ prodCode }, query] = await Promise.all([params, searchParams]);
  const result = await loadPriceHistoryPage(prodCode, todayInManila(), priceHistoryDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden' || result.kind === 'not_found') notFound();
  if (result.kind === 'unavailable') return <ErrorPage />;

  const { access, product, asOfDate, currentPrice, currentPriceEffectiveDate } = result.data;
  const isManager = access.role === 'admin' || access.role === 'superadmin';
  const statusView = priceHistoryStatusView(result.data.records, access.role, query.status);
  const records = statusView.records;
  const historyPath = `/erp/modules/product/${encodeURIComponent(product.productCode)}/price-history`;
  const productActive = product.status !== 'inactive';
  const canAdd = productActive && access.rights.includes('add_price');
  const canEdit = productActive && access.rights.includes('edit_price');
  const canDelete = access.rights.includes('delete_price');
  // No separate Restore right exists; restore uses Delete Price and, as in the other modules, is manager-only.
  const canRestore = isManager && productActive && canDelete;
  const notice = query.notice === 'created' ? 'Price added.'
    : query.notice === 'updated' ? 'Price updated.'
    : query.notice === 'deleted' ? 'Price moved to Inactive.'
    : query.notice === 'restored' ? 'Price restored.' : null;
  // Period labels come only from data already on this page: the active row whose date sets
  // today's price is "Current"; active rows dated after today are "Scheduled".
  const periodOf = (effectiveDate: string, inactive: boolean) => inactive ? null
    : effectiveDate === currentPriceEffectiveDate ? 'current'
    : effectiveDate > asOfDate ? 'scheduled' : null;
  const scheduledCount = result.data.records.filter((row) => periodOf(row.effectiveDate, row.status === 'inactive') === 'scheduled').length;
  const productLabel = [product.productCode, product.description || '—', product.unit || '—'].join(' · ');
  const addPrice = canAdd && <LinkButton href={`/erp/modules/product/${encodeURIComponent(product.productCode)}/price-history/new`} icon={<Plus size={16} aria-hidden="true" />}>Add Price</LinkButton>;

  return (
    <ErpShell role={access.role} modules={access.modules} currentPath="/erp/modules/product">
      <PageHeader
        title="Price History"
        description={productLabel}
        breadcrumbs={[{ label: 'Products', href: LIST_PATH }, { label: `${product.productCode} price history` }]}
        actions={addPrice}
      >
        {notice && <Notice tone="success">{notice}</Notice>}
        {!productActive && <Notice tone="info">This product is inactive. Restore the product before adding, editing or restoring its prices.</Notice>}
      </PageHeader>

      <section aria-label="Current price" className="rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-5">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-meta font-semibold text-muted">Current price as of {formatDate(asOfDate)}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">
              {currentPrice === null ? <><span aria-hidden="true">—</span><span className="sr-only">No current price</span></> : formatMoney(currentPrice)}
            </dd>
          </div>
          <div>
            <dt className="text-meta font-semibold text-muted">In effect since</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">
              {currentPriceEffectiveDate ? <time dateTime={currentPriceEffectiveDate}>{formatDate(currentPriceEffectiveDate)}</time> : 'No price has taken effect yet'}
            </dd>
            <p className="mt-0.5 text-meta text-muted">Latest active effective date</p>
          </div>
          <div>
            <dt className="text-meta font-semibold text-muted">Scheduled changes</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{scheduledCount === 0 ? 'None' : `${scheduledCount} upcoming`}</dd>
            <p className="mt-0.5 text-meta text-muted">Active prices with a future effective date</p>
          </div>
        </dl>
      </section>

      <section aria-label="Price records" className="space-y-4">
        {isManager && statusView.counts && (
          <Toolbar>
            <StatusTabs basePath={historyPath} label="Price status" current={statusView.status} counts={statusView.counts} />
          </Toolbar>
        )}
        <p className="text-meta text-muted">
          <StatusBadge status="Current" tone="success" /> sets today&apos;s price.{' '}
          <StatusBadge status="Scheduled" tone="info" /> takes effect on its future date.
          {!isManager && ' Only active prices are shown.'}
        </p>

        {records.length === 0 ? (
          isManager && statusView.status === 'inactive' ? (
            <EmptyState title="No inactive prices" description="Deleted prices appear here and can be restored." />
          ) : (
            <EmptyState
              title="No price history records to display"
              description={canAdd ? 'Add a price with an effective date to set what this product sells for.' : 'Prices added for this product will appear here.'}
              action={addPrice}
            />
          )
        ) : (
          <Table label={`Price history for ${product.productCode}`} minWidth={isManager ? '52rem' : '30rem'}>
            <THead>
              <tr>
                <Th>Effective Date</Th>
                <Th numeric>Unit Price</Th>
                {isManager && <Th>Status</Th>}
                {isManager && <Th>Stamp</Th>}
                {(canEdit || canDelete) && <Th>Actions</Th>}
              </tr>
            </THead>
            <tbody>
              {records.map((record) => {
                const inactive = record.status === 'inactive';
                const period = periodOf(record.effectiveDate, inactive);
                return (
                  <tr key={record.effectiveDate} className={`${rowClass(inactive)} ${period === 'current' ? 'bg-success-tint/40' : ''}`}>
                    <RowHeader>
                      <time dateTime={record.effectiveDate}>{record.effectiveDate}</time>
                      {period === 'current' && <StatusBadge status="Current" tone="success" className="ml-2 align-middle" />}
                      {period === 'scheduled' && <StatusBadge status="Scheduled" tone="info" className="ml-2 align-middle" />}
                    </RowHeader>
                    <Td numeric className={period === 'current' ? 'font-semibold' : ''}>{formatMoney(record.unitPrice)}</Td>
                    {isManager && <Td><StatusBadge status={inactive ? 'Inactive' : 'Active'} /></Td>}
                    {isManager && <Td muted className="min-w-[11rem]">{record.stamp || '—'}</Td>}
                    {(canEdit || canDelete) && (
                      <Td className="whitespace-nowrap">
                        <RowActions>
                          {canEdit && !inactive && <LinkButton variant="link" href={`/erp/modules/product/${encodeURIComponent(product.productCode)}/price-history/${encodeURIComponent(record.effectiveDate)}/edit`} aria-label={`Edit price effective ${record.effectiveDate}`}>Edit</LinkButton>}
                          {canDelete && !inactive && <PriceStatusAction productCode={product.productCode} effectiveDate={record.effectiveDate} isDeleted={false} />}
                          {canRestore && inactive && <PriceStatusAction productCode={product.productCode} effectiveDate={record.effectiveDate} isDeleted />}
                        </RowActions>
                      </Td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>
    </ErpShell>
  );
}
