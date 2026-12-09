import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Plus } from '@phosphor-icons/react/dist/ssr';
import { customerListDependencies } from '@/lib/customer-list-server';
import { loadCustomerList } from '@/lib/customer-list';
import { EmptyState, LinkButton, Notice, PageHeader, RowActions, RowHeader, StatusBadge, Table, Td, Th, THead, Toolbar, rowClass } from '@/app/ui';
import { ErpShell } from '../../erp-shell';
import { LiveSearch } from '../../live-search';
import { StatusTabs } from '../../status-tabs';
import { CustomerStatusAction } from './customer-status-action';

export const dynamic = 'force-dynamic';

const LIST_PATH = '/erp/modules/customer';

type CustomerPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function ErrorPage({ message }: { message: string }) {
  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-ink">
      <section role="alert" className="mx-auto max-w-xl rounded-panel border border-danger/30 bg-surface p-6 shadow-panel">
        <h1 className="text-title text-ink">Customer Management is unavailable</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <Link href="/" className="button-link mt-4">Return to sign in</Link>
      </section>
    </main>
  );
}

export default async function CustomerPage({ searchParams }: CustomerPageProps) {
  const params = await searchParams;
  const result = await loadCustomerList({ search: params.q, status: params.status }, customerListDependencies());
  if (result.kind === 'unauthenticated') redirect('/');
  if (result.kind === 'forbidden') notFound();
  if (!('access' in result) || !result.access) return <ErrorPage message="Your Customer access could not be verified. Refresh or sign in again." />;

  const { role, modules } = result.access;
  const isManager = role === 'admin' || role === 'superadmin';
  const rights = result.access.rights ?? [];
  const canAdd = rights.includes('add_customer');
  const canEdit = rights.includes('edit_customer');
  const canDelete = rights.includes('delete_customer');
  const canRestore = isManager;
  const canChangeStatus = result.kind === 'ok' && result.customers.some((customer) =>
    customer.status === 'inactive' ? canRestore : canDelete);
  const notice = params.notice === 'created' ? 'Customer added.'
    : params.notice === 'updated' ? 'Customer updated.'
    : params.notice === 'deleted' ? 'Customer moved to Inactive.'
    : params.notice === 'restored' ? 'Customer restored.' : null;
  // "Clear search" keeps the manager's current status tab.
  const clearSearchHref = result.kind === 'ok' && isManager ? `${LIST_PATH}?status=${result.filters.status}` : LIST_PATH;

  return (
    <ErpShell role={role} modules={modules} currentPath={LIST_PATH} moduleLinksUnavailable={result.kind === 'unavailable'}>
      <PageHeader
        title="Customer Management"
        description="Search by customer number, name, address, or payment terms."
        actions={canAdd && <LinkButton href="/erp/modules/customer/new" icon={<Plus size={16} aria-hidden="true" />}>Add Customer</LinkButton>}
      >
        {notice && <Notice tone="success">{notice}</Notice>}
      </PageHeader>

      {result.kind === 'unavailable' ? (
        <Notice tone="error" title="Customer records could not be loaded">Refresh the page or contact an administrator.</Notice>
      ) : result.kind === 'invalid' ? (
        <Notice tone="error">{result.message}</Notice>
      ) : (
        <section aria-label="Customer list" className="space-y-4">
          <Toolbar>
            <LiveSearch
              id="customer-search"
              label="Search customers"
              placeholder="Customer no., name, address or pay terms"
              initialValue={result.filters.search}
              action="/erp/modules/customer"
              hiddenFields={isManager ? { status: result.filters.status } : {}}
            />
            {isManager && result.counts && (
              <StatusTabs
                basePath="/erp/modules/customer"
                label="Customer status"
                current={result.filters.status}
                counts={result.counts}
                search={result.filters.search}
              />
            )}
          </Toolbar>
          {!isManager && <p className="text-meta text-muted">Only active customers are shown.</p>}

          {result.customers.length === 0 ? (
            result.filters.search ? (
              <EmptyState
                kind="no-results"
                title={`No customers match "${result.filters.search}"`}
                description="Check the spelling, or search by customer number, name, address or pay terms."
                action={<LinkButton href={clearSearchHref} variant="secondary">Clear search</LinkButton>}
              />
            ) : isManager && result.filters.status === 'inactive' ? (
              <EmptyState title="No inactive customers" description="Deleted customers appear here and can be restored." />
            ) : (
              <EmptyState
                title="No customers to display"
                description={canAdd ? 'Add the first customer to start recording sales.' : 'Customers added by your team will appear here.'}
                action={canAdd && <LinkButton href="/erp/modules/customer/new" icon={<Plus size={16} aria-hidden="true" />}>Add Customer</LinkButton>}
              />
            )
          ) : (
            <Table label="Customer records" minWidth={isManager ? '56rem' : '40rem'}>
              <THead>
                <tr>
                  <Th>Customer No.</Th>
                  <Th>Customer Name</Th>
                  <Th>Address</Th>
                  <Th>Pay Terms</Th>
                  {isManager && <Th>Status</Th>}
                  {isManager && <Th>Stamp</Th>}
                  {(canEdit || canChangeStatus) && <Th>Actions</Th>}
                </tr>
              </THead>
              <tbody>
                {result.customers.map((customer) => (
                  <tr key={customer.customerNo} className={rowClass(customer.status === 'inactive')}>
                    <RowHeader>{customer.customerNo}</RowHeader>
                    <Td className="min-w-[10rem]">{customer.name || '—'}</Td>
                    <Td className="min-w-[14rem]">{customer.address || '—'}</Td>
                    <Td className="whitespace-nowrap">{customer.paymentTerms || '—'}</Td>
                    {isManager && <Td><StatusBadge status={customer.status === 'inactive' ? 'Inactive' : 'Active'} /></Td>}
                    {isManager && <Td muted className="min-w-[11rem]">{customer.stamp || '—'}</Td>}
                    {(canEdit || canChangeStatus) && (
                      <Td className="whitespace-nowrap">
                        <RowActions>
                          {canEdit && customer.status !== 'inactive' && <LinkButton variant="link" href={`/erp/modules/customer/${encodeURIComponent(customer.customerNo)}/edit`} aria-label={`Edit customer ${customer.customerNo}`}>Edit</LinkButton>}
                          {(customer.status === 'inactive' ? canRestore : canDelete) && (
                            <CustomerStatusAction
                              customerNo={customer.customerNo}
                              isDeleted={customer.status === 'inactive'}
                              canDelete={canDelete}
                              canRestore={canRestore}
                            />
                          )}
                        </RowActions>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </section>
      )}
    </ErpShell>
  );
}
