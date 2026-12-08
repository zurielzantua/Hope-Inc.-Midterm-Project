export type StatusTabValue = 'active' | 'inactive' | 'all';
export type StatusCounts = { active: number; inactive: number; all: number };

export const statusTabOrder: ReadonlyArray<{ value: StatusTabValue; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

export function statusTabHref(basePath: string, status: StatusTabValue, search = '') {
  const params = new URLSearchParams({ status });
  if (search) params.set('q', search);
  return `${basePath}?${params.toString()}`;
}

function countValue(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('Invalid status count');
  }
  return value;
}

export function statusCountsFrom(active: unknown, inactive: unknown): StatusCounts {
  const activeCount = countValue(active);
  const inactiveCount = countValue(inactive);
  return { active: activeCount, inactive: inactiveCount, all: activeCount + inactiveCount };
}
