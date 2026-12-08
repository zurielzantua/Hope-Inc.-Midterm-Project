import type { StatusCounts, StatusTabValue } from '@/lib/status-tabs';
import { RecordStatusTabs } from './record-status-tabs';

type StatusTabsProps = {
  basePath: string;
  label: string;
  current: StatusTabValue;
  counts: StatusCounts;
  search?: string;
};

// Admin/Superadmin status tabs (guide Fig. 9, callout 1): Active / Inactive / All with counts.
// Customer and Product keep this entry point, but it renders the shared RecordStatusTabs so every
// list (Customer, Product, HR, Sales) shows the same tabs with the same markup and print rules.
export function StatusTabs({ basePath, label, current, counts, search = '' }: StatusTabsProps) {
  return RecordStatusTabs({ basePath, label, current, counts, search });
}
