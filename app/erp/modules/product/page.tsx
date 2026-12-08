import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Plus } from '@phosphor-icons/react/dist/ssr';
import { loadProductList } from '@/lib/product-list';
import { productListDependencies } from '@/lib/product-list-server';
import { EmptyState, LinkButton, Notice, PageHeader, RowActions, RowHeader, StatusBadge, Table, Td, Th, THead, Toolbar, formatMoney, rowClass } from '@/app/ui';
import { ErpShell } from '../../erp-shell';
import { LiveSearch } from '../../live-search';
import { StatusTabs } from '../../status-tabs';
import { ProductStatusAction } from './product-status-action';

export const dynamic = 'force-dynamic';

const LIST_PATH = '/erp/modules/product';

type ProductPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function ErrorPage({ message }: { message: string }) {
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink">
      <section role="alert" className="mx-auto max-w-xl rounded-panel border border-danger/30 bg-surface p-6 shadow-panel">
        <h1 className="text-title text-ink">Product Management is unavailable</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <Link href="/" className="button-link mt-4">Return to sign in</Link>
      </section>
    </main>
  );
}

export default async function ProductPage({ searchParams }: ProductPageProps) {
  const params = await searchParams;
  const result = await loadProductList({ search: params.q, status: params.status }, productListDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (!('access' in result) || !result.access) return <ErrorPage message="Your Product access could not be verified. Refresh or sign in again." />;

  const { role, modules, rights } = result.access;
  const isManager = role === 'admin' || role === 'superadmin';
  const canAdd = rights.includes('add_product');
  const canEdit = rights.includes('edit_product');
  const canDelete = rights.includes('delete_product');
  const canRestore = isManager;
  const search = result.kind === 'ok' ? result.filters.search : typeof params.q === 'string' ? params.q : '';
  const status = result.kind === 'ok' ? result.filters.status : typeof params.status === 'string' && ['active', 'inactive', 'all'].includes(params.status) ? params.status : 'all';
  const notice = params.notice === 'created' ? 'Product added.' : params.notice === 'updated' ? 'Product updated.'
    : params.notice === 'deleted' ? 'Product moved to Inactive.' : params.notice === 'restored' ? 'Product restored.' : null;
  // "Clear search" keeps the manager's current status tab.
  const clearSearchHref = isManager ? `${LIST_PATH}?status=${status}` : LIST_PATH;
  const addProduct = canAdd && <LinkButton href="/erp/modules/product/new" icon={<Plus size={16} aria-hidden="true" />}>Add Product</LinkButton>;

  return (
    <ErpShell role={role} modules={modules} currentPath="/erp/modules/product" moduleLinksUnavailable={result.kind === 'unavailable'}>
      <PageHeader
        title="Product Management"
        description="Search by product code, description, or unit. Prices opens a product's effective-dated price history."
        actions={addProduct}
      >
        {notice && <Notice tone="success">{notice}</Notice>}
      </PageHeader>

      <section aria-label="Product list" className="space-y-4">
        <Toolbar>
          <LiveSearch
            id="product-search"
            label="Search products"
            placeholder="Product code, description or unit"
            initialValue={search}
            action="/erp/modules/product"
            hiddenFields={isManager ? { status } : {}}
          />
          {isManager && result.kind === 'ok' && result.counts && (
            <StatusTabs
              basePath="/erp/modules/product"
              label="Product status"
              current={result.filters.status}
              counts={result.counts}
              search={result.filters.search}
            />
          )}
        </Toolbar>
        {!isManager && <p className="text-meta text-muted">Only active products are shown.</p>}

        {result.kind === 'unavailable' ? (
          <Notice tone="error" title="Product records could not be loaded">Refresh the page or contact an administrator.</Notice>
        ) : result.kind === 'invalid' ? (
          <Notice tone="error">{result.message}</Notice>
        ) : result.products.length === 0 ? (
          result.filters.search ? (
            <EmptyState
              kind="no-results"
              title={`No products match "${result.filters.search}"`}
              description="Check the spelling, or search by product code, description or unit (pc, ea, mtr, pkg, ltr)."
              action={<LinkButton href={clearSearchHref} variant="secondary">Clear search</LinkButton>}
            />
          ) : isManager && result.filters.status === 'inactive' ? (
            <EmptyState title="No inactive products" description="Deleted products appear here and can be restored." />
          ) : (
            <EmptyState
              title="No products to display"
              description={canAdd ? 'Add the first product, then give it a price from its Prices page.' : 'Products added by your team will appear here.'}
              action={addProduct}
            />
          )
        ) : (
          <Table label="Product records" minWidth={isManager ? '60rem' : '40rem'}>
            <THead>
              <tr>
                <Th>Product Code</Th>
                <Th>Description</Th>
                <Th>Unit</Th>
                <Th numeric>Current Price</Th>
                {isManager && <Th>Status</Th>}
                {isManager && <Th>Stamp</Th>}
                <Th>Actions</Th>
              </tr>
            </THead>
            <tbody>
              {result.products.map((product) => (
                <tr key={product.productCode} className={rowClass(product.status === 'inactive')}>
                  <RowHeader>{product.productCode}</RowHeader>
                  <Td className="min-w-[12rem]">{product.description || '—'}</Td>
                  <Td className="whitespace-nowrap">{product.unit || '—'}</Td>
                  <Td numeric>
                    {product.currentPrice === null
                      ? <span className="text-muted" title="No price is in effect today">—<span className="sr-only">No current price</span></span>
                      : formatMoney(product.currentPrice)}
                  </Td>
                  {isManager && <Td><StatusBadge status={product.status === 'inactive' ? 'Inactive' : 'Active'} /></Td>}
                  {isManager && <Td muted className="min-w-[11rem]">{product.stamp || '—'}</Td>}
                  <Td className="whitespace-nowrap">
                    <RowActions>
                      {/* Guide 3.4 / Fig. 11: the Prices button opens the product's price history. */}
                      <LinkButton variant="link" href={`/erp/modules/product/${encodeURIComponent(product.productCode)}/price-history`} aria-label={`Prices for product ${product.productCode}`}>Prices</LinkButton>
                      {canEdit && product.status !== 'inactive' && <LinkButton variant="link" href={`/erp/modules/product/${encodeURIComponent(product.productCode)}/edit`} aria-label={`Edit product ${product.productCode}`}>Edit</LinkButton>}
                      {(product.status === 'inactive' ? canRestore : canDelete) && (
                        <ProductStatusAction
                          productCode={product.productCode}
                          isDeleted={product.status === 'inactive'}
                          canDelete={canDelete}
                          canRestore={canRestore}
                        />
                      )}
                    </RowActions>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </ErpShell>
  );
}
