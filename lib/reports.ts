import type { ErpModule } from '@/lib/auth/erp-modules';

/** Report list in the exact order of the guide section 3.7 table (and the prototype report tabs). */
export const REPORTS = [
  { code: 'top-customers', right: 'top_customers', title: 'Top Customers', heading: 'Top Customers by Sales', description: 'Customers ranked by Sales in a date range.' },
  { code: 'product-master-list', right: 'product_master_list', title: 'Product Master List', heading: 'Product Master List (Current Price)', description: 'Active Products and their current effective prices.' },
  { code: 'top-products', right: 'top_products', title: 'Top Products', heading: 'Top Products by Sales Amount', description: 'Products ranked by quantity and Sales amount.' },
  { code: 'active-employees', right: 'active_employees', title: 'Active Employees', heading: 'Active Employees (Not Separated)', description: 'Employees who have not separated.' },
  { code: 'all-employees', right: 'all_employees', title: 'All Employees', heading: 'All Employees (Including Separated)', description: 'Employees, including separated staff.' },
  { code: 'employee-job-history', right: 'employee_job_history', title: 'Employee Job History', heading: 'Employee Job History', description: 'Chronological Job and Department assignments; salary appears only with the View Job History right.' },
  { code: 'top-sales', right: 'top_sales', title: 'Top Sales', heading: 'Top Sales', description: 'Largest complete Sales in a date range.' },
] as const;

export type ReportCode = typeof REPORTS[number]['code'];
/** `format: 'money'` columns hold plain decimal text and are rendered as $1,234.50 (prototype money format). */
export type ReportColumn = { key: string; label: string; format?: 'money' };
export type ReportRow = Record<string, string | null>;
export type ReportEmployeeOption = { employeeNo: string; name: string };
export type ReportAccess = { role: 'user' | 'admin' | 'superadmin'; modules: ErpModule[]; rights: string[] };
/** Top reports echo their filters so the page can show the From / To / Top N form above the results. */
export type TopReportFormValues = { from: string; to: string; topN: string };
export type ReportData = {
  code: ReportCode; title: string; columns: ReportColumn[]; rows: ReportRow[]; subtitle?: string; filters?: TopReportFormValues;
};
export type TopReportFilters = { from: string; to: string; topN: number };
export type ReportQuery = { employee?: unknown; from?: unknown; to?: unknown; topN?: unknown };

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
  listTopCustomers: (filters: TopReportFilters) => Promise<ReportRow[]>;
  listTopProducts: (filters: TopReportFilters) => Promise<ReportRow[]>;
  listTopSales: (filters: TopReportFilters) => Promise<ReportRow[]>;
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

/**
 * Birth Date is personal data (guide section 3.5). Reports follow the HR Employees list rule
 * (lib/employee-list.ts canViewBirthDate): only Admin and Superadmin see it.
 */
export function canViewReportBirthDate(role: ReportAccess['role']) {
  return role === 'admin' || role === 'superadmin';
}

/**
 * Guide section 3.7, Figs. 31/32: Emp No, Last Name, First Name, Gender, Birth Date, Hire Date;
 * All Employees adds Sep Date and an employment Status (Active / Separated from sepDate).
 * Birth Date is omitted entirely for callers who may not see it in HR.
 * Record Status/Stamp are not report columns: reports read active (not soft-deleted) rows only.
 */
function employeeColumns(includeSeparation: boolean, includeBirthDate: boolean): ReportColumn[] {
  return [
    { key: 'employeeNo', label: 'Employee No.' },
    { key: 'lastName', label: 'Last Name' },
    { key: 'firstName', label: 'First Name' },
    { key: 'gender', label: 'Gender' },
    ...(includeBirthDate ? [{ key: 'birthDate', label: 'Birth Date' }] : []),
    { key: 'hireDate', label: 'Hire Date' },
    ...(includeSeparation ? [{ key: 'separationDate', label: 'Separation Date' }, { key: 'employmentStatus', label: 'Status' }] : []),
  ];
}

function isValidReportDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/**
 * Open-ended bounds used when From and/or To is left blank, so a Top report shows every Sale
 * when first opened (the prototype starts with empty dates = all dates) and still accepts a range.
 */
export const REPORT_ALL_DATES = { from: '0001-01-01', to: '9999-12-31' } as const;

/** Sale quantities are stored with two decimals; show whole numbers without ".00" (e.g. 444, 1.25). */
export function reportQuantity(value: string | null) {
  return value && /^\d+\.\d+$/.test(value) ? value.replace(/\.?0+$/, '') : value;
}

function reportFilter(value: unknown) {
  return value === undefined ? '' : typeof value === 'string' ? value.trim() : null;
}

/** Employment status for the All Employees report: an employee with a separation date is Separated. */
export function employmentStatus(separationDate: string | null | undefined) {
  return separationDate ? 'Separated' : 'Active';
}

export function formatReportMoney(value: string | null | undefined) {
  if (value === null || value === undefined || value === '') return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

/** Display text for one report cell; money columns get the $ format, empty cells show an em dash. */
export function reportCellText(column: ReportColumn, row: ReportRow) {
  const value = row[column.key];
  if (column.format === 'money') return formatReportMoney(value) ?? '—';
  return value || '—';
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

export async function loadReportPage(reportCode: unknown, params: ReportQuery, deps: Dependencies): Promise<ReportPageResult> {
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
    if (definition.code === 'top-customers' || definition.code === 'top-products' || definition.code === 'top-sales') {
      const from = reportFilter(params.from);
      const to = reportFilter(params.to);
      const topNValue = reportFilter(params.topN);
      if (from === null || to === null || topNValue === null) return { kind: 'invalid', message: 'Enter one From date, To date, and Top N value.' };
      if (topNValue && !/^\d{1,3}$/.test(topNValue)) return { kind: 'invalid', message: 'Top N must be an integer from 1 to 100.' };
      const topN = topNValue ? Number(topNValue) : 10;
      if (!Number.isSafeInteger(topN) || topN < 1 || topN > 100) return { kind: 'invalid', message: 'Top N must be an integer from 1 to 100.' };
      if ((from && !isValidReportDate(from)) || (to && !isValidReportDate(to)) || (from && to && from > to)) {
        return { kind: 'invalid', message: 'Choose a valid From/To date range.' };
      }
      const filters = { from: from || REPORT_ALL_DATES.from, to: to || REPORT_ALL_DATES.to, topN };
      const rows = definition.code === 'top-customers' ? await deps.listTopCustomers(filters)
        : definition.code === 'top-products' ? await deps.listTopProducts(filters)
        : await deps.listTopSales(filters);
      // Column sets follow guide Figs. 28 (Top Customers), 30 (Top Products) and 34 (Top Sales).
      const columns: ReportColumn[] = definition.code === 'top-customers'
        ? [{ key: 'rank', label: 'Rank' }, { key: 'customerNo', label: 'Customer No.' }, { key: 'customerName', label: 'Customer Name' }, { key: 'salesTotal', label: 'Total Sales', format: 'money' }]
        : definition.code === 'top-products'
          ? [{ key: 'rank', label: 'Rank' }, { key: 'productCode', label: 'Product Code' }, { key: 'description', label: 'Description' }, { key: 'totalQuantity', label: 'Quantity Sold' }, { key: 'salesTotal', label: 'Sales Amount', format: 'money' }]
          : [{ key: 'rank', label: 'Rank' }, { key: 'transactionNo', label: 'Transaction No.' }, { key: 'salesDate', label: 'Sales Date' }, { key: 'customerName', label: 'Customer' }, { key: 'employeeName', label: 'Employee' }, { key: 'salesTotal', label: 'Total', format: 'money' }];
      const range = from && to ? `${from} to ${to}` : from ? `From ${from}` : to ? `Up to ${to}` : 'All dates';
      return { kind: 'ok', access, report: {
        code: definition.code,
        title: definition.heading,
        subtitle: `${range} · Top ${topN} · Sales with unavailable totals are excluded.`,
        columns,
        rows: rows.map((row, index) => ({
          ...row,
          ...(definition.code === 'top-products' ? { totalQuantity: reportQuantity(row.totalQuantity) } : {}),
          rank: String(index + 1),
        })),
        filters: { from, to, topN: String(topN) },
      } };
    }

    if (definition.code === 'product-master-list') {
      return { kind: 'ok', access, report: {
        code: definition.code,
        title: definition.heading,
        columns: [
          { key: 'productCode', label: 'Product Code' }, { key: 'description', label: 'Description' },
          { key: 'unit', label: 'Unit' }, { key: 'currentPrice', label: 'Current Price', format: 'money' },
        ],
        rows: await deps.listProducts(),
      } };
    }

    if (definition.code === 'active-employees' || definition.code === 'all-employees') {
      const includeBirthDate = canViewReportBirthDate(access.role);
      return { kind: 'ok', access, report: {
        code: definition.code,
        title: definition.heading,
        columns: employeeColumns(definition.code === 'all-employees', includeBirthDate),
        rows: (await deps.listEmployees(definition.code)).map(({ birthDate, ...row }) => ({
          ...row,
          ...(includeBirthDate ? { birthDate: birthDate ?? null } : {}),
          ...(definition.code === 'all-employees' ? { employmentStatus: employmentStatus(row.separationDate) } : {}),
        })),
      } };
    }

    const employeeNoValue = params.employee;
    if (employeeNoValue === undefined || employeeNoValue === '') {
      return { kind: 'select_employee', access, title: definition.heading, employees: await deps.listHistoryEmployees() };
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
      title: definition.heading,
      subtitle: history.includesSalary
        ? `${history.employeeNo} · ${history.employeeName}`
        : `${history.employeeNo} · ${history.employeeName} · Salary hidden: the View Job History right is not assigned.`,
      columns: [
        { key: 'effectiveDate', label: 'Effective Date' },
        { key: 'jobCode', label: 'Job Code' },
        { key: 'jobDescription', label: 'Job' },
        { key: 'departmentCode', label: 'Department Code' },
        { key: 'departmentName', label: 'Department' },
        ...(history.includesSalary ? [{ key: 'salary', label: 'Salary', format: 'money' as const }] : []),
        ...(manager ? [{ key: 'recordStatus', label: 'Status' }, { key: 'stamp', label: 'Stamp' }] : []),
      ],
      rows: [...history.records]
        .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || a.jobCode.localeCompare(b.jobCode))
        .map((record) => ({
          effectiveDate: record.effectiveDate,
          jobCode: record.jobCode,
          jobDescription: record.jobDescription,
          departmentCode: record.departmentCode,
          departmentName: record.departmentName,
          ...(history.includesSalary ? { salary: record.salary ?? null } : {}),
          ...(manager ? { recordStatus: record.recordStatus === 'inactive' ? 'Inactive' : 'Active', stamp: record.stamp ?? null } : {}),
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
  const query: ReportQuery = {};
  for (const key of ['employee', 'from', 'to', 'topN'] as const) {
    const values = params.getAll(key);
    if (values.length) query[key] = values.length === 1 ? values[0] : values;
  }
  const result = await loadReportPage(reportCode, query, deps);
  if (result.kind === 'unauthenticated') return json(401, { error: 'Sign in to continue.' });
  if (result.kind === 'forbidden') return json(403, { error: 'You do not have permission to view this report.' });
  if (result.kind === 'not_found') return json(404, { error: 'Report or selected Employee not found.' });
  if (result.kind === 'invalid') return json(400, { error: result.message });
  if (result.kind === 'unavailable') return json(503, { error: 'Report data is temporarily unavailable.' });
  if (result.kind === 'select_employee') return json(400, { error: 'Select an Employee before requesting this report.' });
  if (result.kind !== 'ok') return json(503, { error: 'Report data is temporarily unavailable.' });
  return json(200, result.report);
}
