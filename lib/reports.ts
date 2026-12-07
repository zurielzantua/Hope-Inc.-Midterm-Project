import type { ErpModule } from '@/lib/auth/erp-modules';

export const REPORTS = [
  { code: 'product-master-list', right: 'product_master_list', title: 'Product Master List', description: 'Active Products and their current effective prices.' },
  { code: 'active-employees', right: 'active_employees', title: 'Active Employees', description: 'Employees who have not separated.' },
  { code: 'all-employees', right: 'all_employees', title: 'All Employees', description: 'Employees, including separated staff.' },
  { code: 'employee-job-history', right: 'employee_job_history', title: 'Employee Job History', description: 'Chronological Job and Department assignments; salary appears only with the View Job History right.' },
] as const;

export type ReportCode = typeof REPORTS[number]['code'];
export type ReportColumn = { key: string; label: string };
export type ReportRow = Record<string, string | null>;
export type ReportEmployeeOption = { employeeNo: string; name: string };
export type ReportAccess = { role: 'user' | 'admin' | 'superadmin'; modules: ErpModule[]; rights: string[] };
export type ReportData = { code: ReportCode; title: string; columns: ReportColumn[]; rows: ReportRow[]; subtitle?: string };

type ReportEmployeeHistory = {
  employeeNo: string;
  employeeName: string;
  /** True only when the server read salaries because the actor holds view_job_history. */
  includesSalary: boolean;
  records: Array<{
    effectiveDate: string;
    jobCode: string;
    jobDescription: string | null;
    departmentCode: string | null;
    departmentName: string | null;
    salary?: string | null;
    recordStatus?: 'active' | 'inactive';
    stamp?: string | null;
  }>;
};

type Dependencies = {
  getActor: () => Promise<{ role: string; modules: ErpModule[]; rights: string[]; unavailable: boolean } | null>;
  listProducts: () => Promise<ReportRow[]>;
  listEmployees: (report: 'active-employees' | 'all-employees') => Promise<ReportRow[]>;
  listHistoryEmployees: () => Promise<ReportEmployeeOption[]>;
  getEmployeeHistory: (employeeNo: string) => Promise<ReportEmployeeHistory | null>;
};

type ReportDefinition = typeof REPORTS[number];
type ReportSelection = { definition: ReportDefinition; access: ReportAccess };

export type ReportIndexResult =
  | { kind: 'ok'; access: ReportAccess; reports: ReportDefinition[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'unavailable' };
export type ReportPageResult =
  | { kind: 'ok'; access: ReportAccess; report: ReportData }
  | { kind: 'select_employee'; access: ReportAccess; title: string; employees: ReportEmployeeOption[] }
  | { kind: 'invalid'; message: string }
  | { kind: 'unauthenticated' | 'forbidden' | 'not_found' | 'unavailable' };

function accessFor(actor: { role: string; modules: ErpModule[]; rights: string[]; unavailable: boolean } | null): ReportAccess | null {
  if (!actor || actor.unavailable || !['user', 'admin', 'superadmin'].includes(actor.role) ||
      !actor.modules.some(({ code }) => code === 'reports')) return null;
  return { role: actor.role as ReportAccess['role'], modules: actor.modules, rights: actor.rights };
}

// Guide section 3.7: a report opens with its own report right. For Employee Job History the
// salary column is personal data (guide section 3.5), so it is shown only with View Job History.
function canOpenReport(access: ReportAccess, definition: ReportDefinition) {
  return access.rights.includes(definition.right);
}

function reportSelection(access: ReportAccess, code: unknown): ReportSelection | 'not_found' | 'forbidden' {
  if (typeof code !== 'string') return 'not_found';
  const definition = REPORTS.find((report) => report.code === code);
  if (!definition) return 'not_found';
  if (!canOpenReport(access, definition)) return 'forbidden';
  return { access, definition };
}

function employeeColumns(manager: boolean, includeSeparation: boolean): ReportColumn[] {
  return [
    { key: 'employeeNo', label: 'Employee No.' },
    { key: 'firstName', label: 'First Name' },
    { key: 'lastName', label: 'Last Name' },
    { key: 'gender', label: 'Gender' },
    { key: 'hireDate', label: 'Hire Date' },
    ...(includeSeparation ? [{ key: 'separationDate', label: 'Separation Date' }] : []),
    ...(manager ? [{ key: 'recordStatus', label: 'Status' }, { key: 'stamp', label: 'Stamp' }] : []),
  ];
}

export async function loadReportIndex(deps: Dependencies): Promise<ReportIndexResult> {
  let actor: Awaited<ReturnType<Dependencies['getActor']>>;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  const access = accessFor(actor);
  if (!access) return { kind: 'forbidden' };
  return { kind: 'ok', access, reports: REPORTS.filter((report) => canOpenReport(access, report)) };
}

export async function loadReportPage(reportCode: unknown, employeeNoValue: unknown, deps: Dependencies): Promise<ReportPageResult> {
  let actor: Awaited<ReturnType<Dependencies['getActor']>>;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  const access = accessFor(actor);
  if (!access) return { kind: 'forbidden' };
  const selected = reportSelection(access, reportCode);
  if (selected === 'not_found') return { kind: 'not_found' };
  if (selected === 'forbidden') return { kind: 'forbidden' };
  const { definition } = selected;

  try {
    if (definition.code === 'product-master-list') {
      return { kind: 'ok', access, report: {
        code: definition.code,
        title: definition.title,
        columns: [
          { key: 'productCode', label: 'Product Code' }, { key: 'description', label: 'Description' },
          { key: 'unit', label: 'Unit' }, { key: 'currentPrice', label: 'Current Price' },
        ],
        rows: await deps.listProducts(),
      } };
    }

    if (definition.code === 'active-employees' || definition.code === 'all-employees') {
      return { kind: 'ok', access, report: {
        code: definition.code,
        title: definition.title,
        columns: employeeColumns(access.role !== 'user', definition.code === 'all-employees'),
        rows: await deps.listEmployees(definition.code),
      } };
    }

    if (employeeNoValue === undefined || employeeNoValue === '') {
      return { kind: 'select_employee', access, title: definition.title, employees: await deps.listHistoryEmployees() };
    }
    if (typeof employeeNoValue !== 'string' || !/^[A-Za-z0-9-]{1,5}$/.test(employeeNoValue.trim())) {
      return { kind: 'invalid', message: 'Choose a valid Employee.' };
    }
    const employeeNo = employeeNoValue.trim().toUpperCase();
    const history = await deps.getEmployeeHistory(employeeNo);
    if (!history) return { kind: 'not_found' };
    const manager = access.role !== 'user';
    return { kind: 'ok', access, report: {
      code: definition.code,
      title: definition.title,
      subtitle: history.includesSalary
        ? `${history.employeeNo} · ${history.employeeName}`
        : `${history.employeeNo} · ${history.employeeName} · Salary hidden: the View Job History right is not assigned.`,
      columns: [
        { key: 'effectiveDate', label: 'Effective Date' },
        { key: 'jobCode', label: 'Job Code' },
        { key: 'jobDescription', label: 'Job' },
        { key: 'departmentCode', label: 'Department Code' },
        { key: 'departmentName', label: 'Department' },
        ...(history.includesSalary ? [{ key: 'salary', label: 'Salary' }] : []),
        ...(manager ? [{ key: 'recordStatus', label: 'Status' }, { key: 'stamp', label: 'Stamp' }] : []),
      ],
      rows: history.records.map((record) => ({
        effectiveDate: record.effectiveDate,
        jobCode: record.jobCode,
        jobDescription: record.jobDescription,
        departmentCode: record.departmentCode,
        departmentName: record.departmentName,
        ...(history.includesSalary ? { salary: record.salary ?? null } : {}),
        ...(manager ? { recordStatus: record.recordStatus ?? 'active', stamp: record.stamp ?? null } : {}),
      })),
    } };
  } catch {
    return { kind: 'unavailable' };
  }
}

function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function handleReportRequest(request: Request, reportCode: unknown, deps: Dependencies) {
  let params: URLSearchParams;
  try { params = new URL(request.url).searchParams; }
  catch { return json(400, { error: 'Choose a valid report.' }); }
  const employeeValues = params.getAll('employee');
  const employee = employeeValues.length === 0 ? undefined : employeeValues.length === 1 ? employeeValues[0] : employeeValues;
  const result = await loadReportPage(reportCode, employee, deps);
  if (result.kind === 'unauthenticated') return json(401, { error: 'Sign in to continue.' });
  if (result.kind === 'forbidden') return json(403, { error: 'You do not have permission to view this report.' });
  if (result.kind === 'not_found') return json(404, { error: 'Report or selected Employee not found.' });
  if (result.kind === 'invalid') return json(400, { error: result.message });
  if (result.kind === 'unavailable') return json(503, { error: 'Report data is temporarily unavailable.' });
  if (result.kind === 'select_employee') return json(400, { error: 'Select an Employee before requesting this report.' });
  if (result.kind !== 'ok') return json(503, { error: 'Report data is temporarily unavailable.' });
  return json(200, result.report);
}
