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

export type DashboardStatKey = 'customers' | 'products' | 'employees' | 'sales';
export type DashboardStatDefinition = {
  key: DashboardStatKey;
  label: string;
  detail: string;
  module: ErpModule['code'];
};

// Each card is a live COUNT(*) on the server (guide §4.2). Open orders (balance > 0) and
// revenue depend on the Sprint 4 sale-total and balance views (S4-DBA-01 / S4-DBA-02), which
// do not exist on this base; add those cards with the sales work instead of guessing here.
export const dashboardStatDefinitions: readonly DashboardStatDefinition[] = [
  { key: 'customers', label: 'Active Customers', detail: 'Customers not marked inactive', module: 'customer' },
  { key: 'products', label: 'Active Products', detail: 'Products not marked inactive', module: 'product' },
  { key: 'employees', label: 'Active Employees', detail: 'Active records with no separation date', module: 'human_resources' },
  { key: 'sales', label: 'Sales Transactions', detail: 'Active sales transactions', module: 'sales' },
];

export function visibleDashboardStats(access: Pick<DashboardAccess, 'modules'>) {
  const modules = new Set(access.modules.map(({ code }) => code));
  return dashboardStatDefinitions.filter((stat) => modules.has(stat.module));
}

export type DashboardStat = DashboardStatDefinition & { value: number | null };

export async function loadDashboardStats(
  access: Pick<DashboardAccess, 'modules'>,
  countStat: (key: DashboardStatKey) => Promise<number>,
): Promise<DashboardStat[]> {
  const stats = visibleDashboardStats(access);
  const results = await Promise.allSettled(stats.map((stat) => countStat(stat.key)));
  return stats.map((stat, index) => {
    const result = results[index];
    const value = result.status === 'fulfilled' && Number.isSafeInteger(result.value) && result.value >= 0
      ? result.value
      : null;
    return { ...stat, value };
  });
}
