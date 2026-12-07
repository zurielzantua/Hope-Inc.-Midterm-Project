import type { ErpModule } from '@/lib/auth/erp-modules';

export type DashboardAccess = { role: string; modules: readonly Pick<ErpModule, 'code'>[]; rights: readonly string[] };

export type QuickAction = {
  key: string;
  label: string;
  href: string;
  enabled: boolean;
  reason?: string;
};

type QuickActionDefinition = {
  key: string;
  label: string;
  href: string;
  module?: ErpModule['code'];
  right?: string;
  managersOnly?: boolean;
};

// Guide §3.2 / Fig. 8: Quick Actions are built on the server from the signed-in person's
// modules and rights. Missing access greys the action out instead of hiding it.
const quickActionDefinitions: readonly QuickActionDefinition[] = [
  { key: 'customers', label: 'View Customers', href: '/erp/modules/customer', module: 'customer' },
  { key: 'add-customer', label: 'Add Customer', href: '/erp/modules/customer/new', module: 'customer', right: 'add_customer' },
  { key: 'products', label: 'Manage Products', href: '/erp/modules/product', module: 'product' },
  { key: 'add-product', label: 'Add Product', href: '/erp/modules/product/new', module: 'product', right: 'add_product' },
  { key: 'human-resources', label: 'Human Resources', href: '/erp/modules/human-resources', module: 'human_resources' },
  { key: 'sales', label: 'Sales', href: '/erp/modules/sales', module: 'sales' },
  { key: 'reports', label: 'Reports', href: '/erp/modules/reports', module: 'reports' },
  { key: 'users', label: 'Manage Users', href: '/erp/users', managersOnly: true },
];

export function isDashboardManager(role: string) {
  return role === 'admin' || role === 'superadmin';
}

export function buildQuickActions(access: DashboardAccess): QuickAction[] {
  const modules = new Set(access.modules.map(({ code }) => code));
  const rights = new Set(access.rights);
  const manager = isDashboardManager(access.role);
  return quickActionDefinitions
    // Users never see Manage Users (prototype + guide Fig. 8); it is not a greyed-out right.
    .filter((action) => !action.managersOnly || manager)
    .map(({ key, label, href, module, right }) => {
      const hasModule = !module || modules.has(module);
      const hasRight = !right || rights.has(right);
      const enabled = hasModule && hasRight;
      return enabled
        ? { key, label, href, enabled }
        : { key, label, href, enabled, reason: hasModule ? 'Requires the matching right' : 'Module not assigned' };
    });
}

export type DashboardStatKey = 'customers' | 'products' | 'employees' | 'sales' | 'openOrders' | 'revenue';
export type DashboardStatDefinition = {
  key: DashboardStatKey;
  label: string;
  detail: string;
  module: ErpModule['code'];
  format: 'count' | 'amount';
  // Balance-derived figures follow the S4-DEV-03/06 decision: the 36-right catalogue has no
  // payment right, so payments and balances are Admin/Superadmin only (with the Sales module).
  managersOnly?: boolean;
};

// Each card is a live server-side query (guide §3.2, §4.2). Counts are COUNT(*) on active rows;
// Open Orders and Revenue come from the S4-DBA-02 sales_payment_balance view (active Sales only,
// totals from S4-DBA-01 sales_totals, active payments only).
export const dashboardStatDefinitions: readonly DashboardStatDefinition[] = [
  { key: 'customers', label: 'Active Customers', detail: 'Customers not marked inactive', module: 'customer', format: 'count' },
  { key: 'products', label: 'Active Products', detail: 'Products not marked inactive', module: 'product', format: 'count' },
  { key: 'employees', label: 'Active Employees', detail: 'Active records with no separation date', module: 'human_resources', format: 'count' },
  { key: 'sales', label: 'Sales Transactions', detail: 'Active sales transactions', module: 'sales', format: 'count' },
  { key: 'openOrders', label: 'Open Orders', detail: 'Active sales with a balance above 0.00', module: 'sales', format: 'count', managersOnly: true },
  { key: 'revenue', label: 'Revenue', detail: 'Sum of active sale totals', module: 'sales', format: 'amount', managersOnly: true },
];

export type DashboardStatAccess = Pick<DashboardAccess, 'modules'> & { role?: string };

export function visibleDashboardStats(access: DashboardStatAccess) {
  const modules = new Set(access.modules.map(({ code }) => code));
  const manager = isDashboardManager(access.role ?? '');
  return dashboardStatDefinitions.filter((stat) => modules.has(stat.module) && (!stat.managersOnly || manager));
}

export type DashboardStat = DashboardStatDefinition & { value: number | string | null };

const amountPattern = /^\d+\.\d{2}$/;

function validStatValue(stat: DashboardStatDefinition, value: unknown): number | string | null {
  if (stat.format === 'amount') return typeof value === 'string' && amountPattern.test(value) ? value : null;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export async function loadDashboardStats(
  access: DashboardStatAccess,
  countStat: (key: DashboardStatKey) => Promise<number | string>,
): Promise<DashboardStat[]> {
  const stats = visibleDashboardStats(access);
  const results = await Promise.allSettled(stats.map((stat) => countStat(stat.key)));
  return stats.map((stat, index) => {
    const result = results[index];
    return { ...stat, value: result.status === 'fulfilled' ? validStatValue(stat, result.value) : null };
  });
}

export type SaleBalanceSummary = { openOrders: number | null; revenue: string | null };

const ZERO = BigInt(0);
const HUNDRED = BigInt(100);

function cents(value: unknown, signed: boolean): bigint {
  const match = typeof value === 'string' ? /^(-?)(\d+)\.(\d{2})$/.exec(value) : null;
  if (!match || (!signed && match[1])) throw new Error('Invalid sale balance amount');
  const amount = BigInt(match[2]) * HUNDRED + BigInt(match[3]);
  return match[1] ? -amount : amount;
}

// Summarises S4-DBA-02 sales_payment_balance rows with exact cent arithmetic. A legacy unpriced
// Sale has a NULL total and balance, so neither figure can be stated honestly: both are null.
export function summarizeSaleBalances(rows: readonly unknown[]): SaleBalanceSummary {
  let openOrders = 0;
  let revenue = ZERO;
  let unpriced = false;
  for (const value of rows) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid sale balance row');
    const row = value as Record<string, unknown>;
    if (typeof row.transno !== 'string') throw new Error('Invalid sale balance row');
    if (row.sales_total === null) {
      if (row.balance !== null) throw new Error('Invalid sale balance row');
      unpriced = true;
      continue;
    }
    revenue += cents(row.sales_total, false);
    if (cents(row.balance, true) > ZERO) openOrders += 1;
  }
  if (unpriced) return { openOrders: null, revenue: null };
  const whole = revenue / HUNDRED;
  const fraction = (revenue % HUNDRED).toString().padStart(2, '0');
  return { openOrders, revenue: `${whole}.${fraction}` };
}
