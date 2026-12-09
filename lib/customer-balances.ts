import type { SalesActor } from '@/lib/sales';
import type { PaymentAccess } from '@/lib/payments';

export type CustomerBalanceRow = {
  customerNo: string;
  customerName: string | null;
  salesTotal: string | null;
  paymentsTotal: string;
  balance: string | null;
};

type Dependencies = {
  getActor: () => Promise<SalesActor | null>;
  listCustomerBalances: () => Promise<CustomerBalanceRow[]>;
};

export type CustomerBalancesPageResult =
  | { kind: 'ok'; access: PaymentAccess; balances: CustomerBalanceRow[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'unavailable' };

function managerActor(actor: SalesActor | null): actor is SalesActor & { role: 'admin' | 'superadmin' } {
  return Boolean(actor && !actor.unavailable &&
    (actor.role === 'admin' || actor.role === 'superadmin') &&
    actor.modules.some(({ code }) => code === 'sales'));
}

export async function loadCustomerBalancesPage(deps: Dependencies): Promise<CustomerBalancesPageResult> {
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  if (!managerActor(actor)) return { kind: 'forbidden' };
  try {
    return {
      kind: 'ok',
      access: { role: actor.role, modules: actor.modules },
      balances: await deps.listCustomerBalances(),
    };
  } catch {
    return { kind: 'unavailable' };
  }
}
