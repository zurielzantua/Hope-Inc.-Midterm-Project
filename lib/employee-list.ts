import type { ErpModule } from '@/lib/auth/erp-modules';

export type EmployeeRole = 'user' | 'admin' | 'superadmin';
export type EmployeeRecordStatus = 'active' | 'inactive' | 'all';
export type EmploymentStatus = 'employed' | 'separated' | 'all';
export type EmployeeListRow = {
  employeeNo: string;
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  hireDate: string | null;
  separationDate: string | null;
  employmentStatus: 'employed' | 'separated';
  birthDate?: string | null;
  recordStatus?: 'active' | 'inactive';
  stamp?: string | null;
  currentJobCode?: string | null;
  currentJobDescription?: string | null;
  currentDepartmentCode?: string | null;
  currentDepartmentName?: string | null;
  currentEffectiveDate?: string | null;
};
export type EmployeeListFilters = {
  search: string;
  recordStatus: EmployeeRecordStatus;
  employmentStatus: EmploymentStatus;
};
export type EmployeeStatusCounts = { active: number; inactive: number; all: number };
export type EmployeeCountQuery = { search: string; employmentStatus: EmploymentStatus };
export type EmployeeListAccess = {
  userId: string;
  role: string;
  modules: ErpModule[];
  rights: string[];
  unavailable: boolean;
};

export type EmployeeQuery = EmployeeListFilters & {
  role: EmployeeRole;
  includeBirthDate: boolean;
  includeCurrentPosition: boolean;
};
type Dependencies = {
  getAccess: () => Promise<EmployeeListAccess | null>;
  listEmployees: (query: EmployeeQuery) => Promise<EmployeeListRow[]>;
  countEmployees?: (query: EmployeeCountQuery) => Promise<{ active: number; inactive: number }>;
};
type Access = {
  role: EmployeeRole;
  modules: ErpModule[];
  rights: string[];
  canViewBirthDate: boolean;
  canViewJobHistory: boolean;
};
export type EmployeeListResult =
  | { kind: 'ok'; access: Access; filters: EmployeeListFilters; employees: EmployeeListRow[]; counts?: EmployeeStatusCounts }
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'invalid'; access: Access; message: string }
  | { kind: 'unavailable'; access?: Access };

const roles = new Set<EmployeeRole>(['user', 'admin', 'superadmin']);
const recordStatuses = new Set<EmployeeRecordStatus>(['active', 'inactive', 'all']);
const employmentStatuses = new Set<EmploymentStatus>(['employed', 'separated', 'all']);
const searchLimit = 100;

export function employeeSearchFilter(search: string) {
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const literal = pattern.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  return ['empno', 'firstname', 'lastname'].map((column) => `${column}.ilike."${literal}"`).join(',');
}

export async function loadEmployeeList(
  params: { search?: unknown; recordStatus?: unknown; employmentStatus?: unknown },
  deps: Dependencies,
): Promise<EmployeeListResult> {
  let current: EmployeeListAccess | null;
  try { current = await deps.getAccess(); }
  catch { return { kind: 'unavailable' }; }
  if (!current) return { kind: 'unauthenticated' };
  if (!roles.has(current.role as EmployeeRole)) return { kind: 'forbidden' };

  const role = current.role as EmployeeRole;
  const canViewBirthDate = role === 'admin' || role === 'superadmin';
  const canViewJobHistory = current.rights.includes('view_job_history');
  const access: Access = {
    role,
    modules: current.modules,
    rights: current.rights,
    canViewBirthDate,
    canViewJobHistory,
  };
  if (current.unavailable) return { kind: 'unavailable', access };
  if (!current.modules.some(({ code }) => code === 'human_resources')) return { kind: 'forbidden' };

  if (params.search !== undefined && typeof params.search !== 'string') {
    return { kind: 'invalid', access, message: 'Enter a valid employee search.' };
  }
  if (params.recordStatus !== undefined &&
      (typeof params.recordStatus !== 'string' || !recordStatuses.has(params.recordStatus as EmployeeRecordStatus))) {
    return { kind: 'invalid', access, message: 'Choose a valid employee record status.' };
  }
  if (params.employmentStatus !== undefined &&
      (typeof params.employmentStatus !== 'string' || !employmentStatuses.has(params.employmentStatus as EmploymentStatus))) {
    return { kind: 'invalid', access, message: 'Choose a valid employment status.' };
  }

  const search = (params.search ?? '').trim();
  if (search.length > searchLimit || /[\u0000-\u001f\u007f]/.test(search)) {
    return { kind: 'invalid', access, message: `Search must be ${searchLimit} characters or fewer.` };
  }
  const recordStatus = role === 'user'
    ? 'active'
    : (params.recordStatus as EmployeeRecordStatus | undefined) ?? 'all';
  const employmentStatus = (params.employmentStatus as EmploymentStatus | undefined) ?? 'all';
  const filters = { search, recordStatus, employmentStatus };

  try {
    const [employees, counted] = await Promise.all([
      deps.listEmployees({
        role,
        ...filters,
        includeBirthDate: canViewBirthDate,
        includeCurrentPosition: canViewJobHistory,
      }),
      role !== 'user' && deps.countEmployees
        ? deps.countEmployees({ search, employmentStatus })
        : Promise.resolve(null),
    ]);
    if (!counted) return { kind: 'ok', access, filters, employees };
    const counts = { active: counted.active, inactive: counted.inactive, all: counted.active + counted.inactive };
    return { kind: 'ok', access, filters, employees, counts };
  } catch {
    return { kind: 'unavailable', access };
  }
}

function privateJson(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function handleEmployeeListRequest(request: Request, deps: Dependencies) {
  let params: URLSearchParams;
  try { params = new URL(request.url).searchParams; }
  catch { return privateJson(400, { error: 'Enter valid employee list filters.' }); }

  const searchValues = params.getAll('q');
  const recordStatusValues = params.getAll('recordStatus');
  const employmentStatusValues = params.getAll('employmentStatus');
  const result = await loadEmployeeList({
    search: searchValues.length > 1 ? searchValues : searchValues[0],
    recordStatus: recordStatusValues.length > 1 ? recordStatusValues : recordStatusValues[0],
    employmentStatus: employmentStatusValues.length > 1 ? employmentStatusValues : employmentStatusValues[0],
  }, deps);

  if (result.kind === 'unauthenticated') return privateJson(401, { error: 'Sign in to continue.' });
  if (result.kind === 'forbidden') return privateJson(403, { error: 'You do not have access to Human Resources.' });
  if (result.kind === 'invalid') return privateJson(400, { error: result.message });
  if (result.kind === 'unavailable') return privateJson(503, { error: 'Employee records are temporarily unavailable.' });
  return privateJson(200, {
    employees: result.employees,
    ...(result.counts ? { counts: result.counts } : {}),
    search: result.filters.search,
    recordStatus: result.filters.recordStatus,
    employmentStatus: result.filters.employmentStatus,
    canViewBirthDate: result.access.canViewBirthDate,
    canViewJobHistory: result.access.canViewJobHistory,
  });
}
