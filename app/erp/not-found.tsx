import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { ErpShell } from './erp-shell';
import { LinkButton, PageHeader, Panel } from '@/app/ui';

// Shown for every notFound() inside /erp: a module or page the account cannot open,
// and a record that does not exist. Both use the same wording so the page never
// reveals whether a record exists.
const ERP_NOT_AVAILABLE_TITLE = "This page isn't available for your account";
const ERP_NOT_AVAILABLE_TEXT = 'It may not exist, or your account may not have access to it. Ask an Administrator if you need this module.';

function message() {
  return (
    <Panel>
      <PageHeader title={ERP_NOT_AVAILABLE_TITLE} description={ERP_NOT_AVAILABLE_TEXT} />
      <LinkButton href="/erp" className="mt-4">Back to Dashboard</LinkButton>
    </Panel>
  );
}

export default async function ErpNotFound() {
  const moduleAccess = await loadCurrentErpModules().catch(() => null);
  if (!moduleAccess) {
    return (
      <main className="min-h-screen bg-cloud px-4 py-5 text-ink sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">{message()}</div>
      </main>
    );
  }

  return (
    <ErpShell role={moduleAccess.role} modules={moduleAccess.modules} currentPath="" moduleLinksUnavailable={moduleAccess.unavailable}>
      {message()}
    </ErpShell>
  );
}
