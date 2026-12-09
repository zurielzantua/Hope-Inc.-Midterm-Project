import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { customerListDependencies } from '@/lib/customer-list-server';
import { loadCustomerList } from '@/lib/customer-list';
import { ErpShell } from '../../erp-shell';
import { LiveSearch } from '../../live-search';
import { StatusTabs } from '../../status-tabs';
import { CustomerStatusAction } from './customer-status-action';

export const dynamic = 'force-dynamic';

type CustomerPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function ErrorPage({ message }: { message: string }) {
  return (
    <main className="min-h-screen bg-cloud px-4 py-5 text-ink sm:px-6 lg:px-8">
      <section role="alert" className="mx-auto max-w-3xl rounded-md border border-error/30 bg-surface p-5 shadow-soft">
        <h1 className="font-display text-xl font-bold text-navy">Customer Management is unavailable</h1>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <Link href="/" className="mt-4 inline-flex font-semibold text-teal underline">Return to sign in</Link>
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

  return (
    <ErpShell role={role} modules={modules} currentPath="/erp/modules/customer" moduleLinksUnavailable={result.kind === 'unavailable'}>
      <header className="rounded-md bg-navy px-5 py-4 text-white">
        <p className="text-sm font-semibold">HOPE, INC. / ERP SYSTEM</p>
        <p className="text-xs text-white/70">ERP · CUSTOMER MANAGEMENT</p>
      </header>

      <section className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">Customer module</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">Customer Management</h1>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="mt-2 text-sm text-muted">Search by customer number, name, address, or payment terms.</p>
          {canAdd && <Link href="/erp/modules/customer/new" className="button-primary">Add Customer</Link>}
        </div>

        {notice && <p role="status" className="mt-4 rounded-md border border-teal/30 bg-teal/10 px-4 py-3 text-sm text-ink">{notice}</p>}

        {result.kind === 'unavailable' ? (
          <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">
            Customer records could not be loaded. Refresh the page or contact an administrator.
          </p>
        ) : result.kind === 'invalid' ? (
          <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">
            {result.message}
          </p>
        ) : (
          <>
            <LiveSearch
              id="customer-search"
              label="Search customers"
              placeholder="Customer no., name, address or pay terms"
              initialValue={result.filters.search}
              action="/erp/modules/customer"
              hiddenFields={isManager ? { status: result.filters.status } : {}}
            />
            {!isManager && <p className="mt-2 text-sm text-muted">Only active customers are shown.</p>}

            {isManager && result.counts && (
              <StatusTabs
                basePath="/erp/modules/customer"
                label="Customer status"
                current={result.filters.status}
                counts={result.counts}
                search={result.filters.search}
              />
            )}

            {result.customers.length === 0 ? (
              <p className="mt-5 rounded-md border border-line bg-surface px-4 py-5 text-sm text-muted">
                {result.filters.search ? 'No customers match this search.' : 'No customers to display.'}
              </p>
            ) : (
              <div className="mt-5 overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
                  <caption className="sr-only">Customer records</caption>
                  <thead className="bg-cloud text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Customer No.</th>
                      <th scope="col" className="px-4 py-3">Customer Name</th>
                      <th scope="col" className="px-4 py-3">Address</th>
                      <th scope="col" className="px-4 py-3">Pay Terms</th>
                      {isManager && <th scope="col" className="px-4 py-3">Status</th>}
                      {isManager && <th scope="col" className="px-4 py-3">Stamp</th>}
                      {(canEdit || canChangeStatus) && <th scope="col" className="px-4 py-3">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {result.customers.map((customer) => (
                      <tr key={customer.customerNo} className={`border-t border-line ${customer.status === 'inactive' ? 'bg-cloud text-muted' : 'bg-surface text-ink'}`}>
                        <th scope="row" className="whitespace-nowrap px-4 py-3 font-semibold">{customer.customerNo}</th>
                        <td className="px-4 py-3">{customer.name || '—'}</td>
                        <td className="px-4 py-3">{customer.address || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3">{customer.paymentTerms || '—'}</td>
                        {isManager && <td className="whitespace-nowrap px-4 py-3">{customer.status === 'inactive' ? 'Inactive' : 'Active'}</td>}
                        {isManager && <td className="px-4 py-3">{customer.stamp || '—'}</td>}
                        {(canEdit || canChangeStatus) && (
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-3">
                              {canEdit && customer.status !== 'inactive' && <Link href={`/erp/modules/customer/${encodeURIComponent(customer.customerNo)}/edit`} className="font-semibold text-teal underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal">Edit</Link>}
                              {(customer.status === 'inactive' ? canRestore : canDelete) && (
                                <CustomerStatusAction
                                  customerNo={customer.customerNo}
                                  isDeleted={customer.status === 'inactive'}
                                  canDelete={canDelete}
                                  canRestore={canRestore}
                                />
                              )}
                            </div>
                          </td>
                        )}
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
