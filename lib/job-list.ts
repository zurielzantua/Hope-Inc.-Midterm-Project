import type { ErpModule } from '@/lib/auth/erp-modules';

export type JobRole = 'user' | 'admin' | 'superadmin';
export type JobStatusFilter = 'active' | 'inactive' | 'all';
export type JobListRow = {
  jobCode: string;
  description: string | null;
  status?: 'active' | 'inactive';
  stamp?: string | null;
};
export type JobListFilters = { search: string; status: JobStatusFilter };
export type JobStatusCounts = { active: number; inactive: number; all: number };
export type JobListAccess = {
  role: string;
  modules: ErpModule[];
  rights?: string[];
  unavailable: boolean;
};

type JobQuery = JobListFilters & { role: JobRole };
type Dependencies = {
  getAccess: () => Promise<JobListAccess | null>;
  listJobs: (query: JobQuery) => Promise<JobListRow[]>;
  countJobs?: (query: { search: string }) => Promise<{ active: number; inactive: number }>;
};
type Access = { role: JobRole; modules: ErpModule[]; rights: string[] };
export type JobListResult =
  | { kind: 'ok'; access: Access; filters: JobListFilters; jobs: JobListRow[]; counts?: JobStatusCounts }
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'invalid'; access: Access; message: string }
  | { kind: 'unavailable'; access?: Access };

const roles = new Set<JobRole>(['user', 'admin', 'superadmin']);
const statuses = new Set<JobStatusFilter>(['active', 'inactive', 'all']);
const searchLimit = 100;

export function jobSearchFilter(search: string) {
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const literal = pattern.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  return ['jobcode', 'jobdesc'].map((column) => `${column}.ilike."${literal}"`).join(',');
}

export async function loadJobList(
  params: { search?: unknown; status?: unknown },
  deps: Dependencies,
): Promise<JobListResult> {
  let current: JobListAccess | null;
  try { current = await deps.getAccess(); }
  catch { return { kind: 'unavailable' }; }
  if (!current) return { kind: 'unauthenticated' };
  if (!roles.has(current.role as JobRole)) return { kind: 'forbidden' };

  const role = current.role as JobRole;
  const access = { role, modules: current.modules, rights: current.rights ?? [] };
  if (current.unavailable) return { kind: 'unavailable', access };
  if (!current.modules.some(({ code }) => code === 'human_resources')) return { kind: 'forbidden' };

  if (params.search !== undefined && typeof params.search !== 'string') {
    return { kind: 'invalid', access, message: 'Enter a valid job search.' };
  }
  if (params.status !== undefined &&
      (typeof params.status !== 'string' || !statuses.has(params.status as JobStatusFilter))) {
    return { kind: 'invalid', access, message: 'Choose a valid job status filter.' };
  }

  const search = (params.search ?? '').trim();
  if (search.length > searchLimit || /[\u0000-\u001f\u007f]/.test(search)) {
    return { kind: 'invalid', access, message: `Search must be ${searchLimit} characters or fewer.` };
  }
  const status = role === 'user'
    ? 'active'
    : (params.status as JobStatusFilter | undefined) ?? 'all';
  const filters = { search, status };

  try {
    const [jobs, counted] = await Promise.all([
      deps.listJobs({ role, ...filters }),
      role !== 'user' && deps.countJobs ? deps.countJobs({ search }) : Promise.resolve(null),
    ]);
    if (!counted) return { kind: 'ok', access, filters, jobs };
    const counts = { active: counted.active, inactive: counted.inactive, all: counted.active + counted.inactive };
    return { kind: 'ok', access, filters, jobs, counts };
  } catch {
    return { kind: 'unavailable', access };
  }
}

function privateJson(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function handleJobListRequest(request: Request, deps: Dependencies) {
  let params: URLSearchParams;
  try { params = new URL(request.url).searchParams; }
  catch { return privateJson(400, { error: 'Enter valid job list filters.' }); }

  const searchValues = params.getAll('q');
  const statusValues = params.getAll('status');
  const result = await loadJobList({
    search: searchValues.length > 1 ? searchValues : searchValues[0],
    status: statusValues.length > 1 ? statusValues : statusValues[0],
  }, deps);

  if (result.kind === 'unauthenticated') return privateJson(401, { error: 'Sign in to continue.' });
  if (result.kind === 'forbidden') return privateJson(403, { error: 'You do not have access to Human Resources.' });
  if (result.kind === 'invalid') return privateJson(400, { error: result.message });
  if (result.kind === 'unavailable') return privateJson(503, { error: 'Job records are temporarily unavailable.' });
  return privateJson(200, {
    jobs: result.jobs,
    ...(result.counts ? { counts: result.counts } : {}),
    search: result.filters.search,
    status: result.filters.status,
  });
}
