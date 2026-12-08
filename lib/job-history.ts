import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';

export type JobHistoryRole = 'user' | 'admin' | 'superadmin';
export type JobHistoryActor = {
  userId: string;
  role: string;
  modules: ErpModule[];
  rights: string[];
  unavailable: boolean;
};
export type HistoryEmployee = {
  employeeNo: string;
  firstName: string | null;
  lastName: string | null;
  recordStatus?: 'active' | 'inactive';
  stamp?: string | null;
};
export type HistoryJobOption = { jobCode: string; description: string | null };
export type HistoryDepartmentOption = { departmentCode: string; name: string | null };
export type JobHistoryRecord = {
  jobCode: string;
  jobDescription: string | null;
  departmentCode: string | null;
  departmentName: string | null;
  effectiveDate: string;
  isCurrent: boolean;
  salary?: string | null;
  recordStatus?: 'active' | 'inactive';
  stamp?: string | null;
};
export type JobHistoryEditRecord = Omit<JobHistoryRecord, 'jobDescription' | 'departmentName' | 'isCurrent'>;

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<JobHistoryActor | null>;
  getEmployee: (employeeNo: string, role: JobHistoryRole) => Promise<HistoryEmployee | null>;
  listHistory: (employeeNo: string) => Promise<JobHistoryRecord[]>;
  getCurrentPosition: (employeeNo: string) => Promise<{
    jobCode: string;
    jobDescription: string | null;
    departmentCode: string | null;
    departmentName: string | null;
    effectiveDate: string;
  } | null>;
  listActiveJobs: () => Promise<HistoryJobOption[]>;
  listActiveDepartments: () => Promise<HistoryDepartmentOption[]>;
  getHistoryForEdit: (employeeNo: string, jobCode: string, effectiveDate: string) => Promise<JobHistoryEditRecord | null>;
  // Status-only lookup for Edit Job History without View Job History: tells
  // whether the row exists and is active, without any history details or salary.
  getHistoryEditStatus: (employeeNo: string, jobCode: string, effectiveDate: string) => Promise<'active' | 'inactive' | null>;
  isEmployeeActive: (employeeNo: string) => Promise<boolean>;
  isJobActive: (jobCode: string) => Promise<boolean>;
  isDepartmentActive: (departmentCode: string) => Promise<boolean>;
  createHistory: (employeeNo: string, input: CreateHistoryInput) => Promise<void>;
  updateHistory: (employeeNo: string, jobCode: string, effectiveDate: string, input: UpdateHistoryInput) => Promise<boolean>;
  updateHistoryStatus: (employeeNo: string, jobCode: string, effectiveDate: string, isDeleted: boolean) => Promise<boolean>;
};

export type CreateHistoryInput = {
  jobCode: string;
  departmentCode: string;
  effectiveDate: string;
  salary: string;
};
export type UpdateHistoryInput = Omit<CreateHistoryInput, 'salary'> & { salary?: string };

const EMPLOYEE_NO = /^[A-Z0-9-]{1,5}$/;
const JOB_CODE = /^[A-Z0-9-]{1,4}$/;
const DEPARTMENT_CODE = /^[A-Z0-9-]{1,4}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validRole(role: string): role is JobHistoryRole {
  return role === 'user' || role === 'admin' || role === 'superadmin';
}

function normalizedCode(value: unknown, pattern: RegExp) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return pattern.test(normalized) ? normalized : null;
}

function normalizedEmployeeNo(value: unknown) {
  return normalizedCode(value, EMPLOYEE_NO);
}

export function isValidEffectiveDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

export function normalizeSalary(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length > 11 || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [rawWhole, fraction = ''] = value.trim().split('.');
  const whole = rawWhole.replace(/^0+(?=\d)/, '');
  if (whole.length > 8) return null;
  return `${whole}.${fraction.padEnd(2, '0')}`;
}

function parseHistoryFields(value: Record<string, unknown>): Omit<CreateHistoryInput, 'salary'> | null {
  const jobCode = normalizedCode(value.jobCode, JOB_CODE);
  const departmentCode = normalizedCode(value.departmentCode, DEPARTMENT_CODE);
  if (!jobCode || !departmentCode || !isValidEffectiveDate(value.effectiveDate)) return null;
  return { jobCode, departmentCode, effectiveDate: value.effectiveDate };
}

function parseCreateInput(value: unknown): CreateHistoryInput | null {
  if (!isRecord(value) || Object.keys(value).length !== 4 ||
      ['jobCode', 'departmentCode', 'effectiveDate', 'salary'].some((key) => !Object.hasOwn(value, key))) return null;
  const fields = parseHistoryFields(value);
  const salary = normalizeSalary(value.salary);
  return fields && salary ? { ...fields, salary } : null;
}

function parseUpdateInput(value: unknown): UpdateHistoryInput | null {
  if (!isRecord(value) || Object.keys(value).some((key) => !['jobCode', 'departmentCode', 'effectiveDate', 'salary'].includes(key)) ||
      ['jobCode', 'departmentCode', 'effectiveDate'].some((key) => !Object.hasOwn(value, key))) return null;
  const fields = parseHistoryFields(value);
  if (!fields) return null;
  if (!Object.hasOwn(value, 'salary')) return fields;
  const salary = normalizeSalary(value.salary);
  return salary ? { ...fields, salary } : null;
}

function activeParentError(error: unknown) {
  return isRecord(error) && error.code === '23514' && error.message === 'active_parent_required';
}

function writeFailure(error: unknown) {
  if (isRecord(error) && error.code === '23505') {
    return json(409, { error: 'An employee can have only one Job History entry on each effective date.' });
  }
  if (activeParentError(error)) {
    return json(409, { code: 'INACTIVE_PARENT', message: 'Job History requires an active Employee, Job, and Department.' });
  }
  if (isRecord(error) && (error.code === '23503' || error.code === '23514')) {
    return json(400, { error: 'Enter valid Job History values and use active referenced records.' });
  }
  return json(503, { error: 'Job History could not be saved. Try again or contact an administrator.' });
}

async function actorForWrite(
  request: Request,
  requiredRight: 'add_job_history' | 'edit_job_history' | 'delete_job_history' | null,
  deps: Dependencies,
) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return { response: json(403, { error: 'Request not allowed.' }) };
  }
  let actor: JobHistoryActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Human Resources is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (actor.unavailable) return { response: json(503, { error: 'Human Resources is temporarily unavailable.' }) };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'human_resources') ||
      (requiredRight !== null && !actor.rights.includes(requiredRight))) {
    return { response: json(403, { error: 'You do not have permission to perform this Job History action.' }) };
  }
  return { actor: { ...actor, role: actor.role } };
}

async function readBody(request: Request) {
  try { return await request.json(); }
  catch { return null; }
}

export type JobHistoryPageData = {
  access: { role: JobHistoryRole; modules: ErpModule[]; rights: string[] };
  employee: HistoryEmployee;
  records: JobHistoryRecord[];
  currentPosition: {
    jobCode: string;
    jobDescription: string | null;
    departmentCode: string | null;
    departmentName: string | null;
    effectiveDate: string;
  } | null;
  jobs: HistoryJobOption[];
  departments: HistoryDepartmentOption[];
};

export type JobHistoryPageResult =
  | { kind: 'ok'; data: JobHistoryPageData }
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'not_found' }
  | { kind: 'unavailable' };

export async function loadJobHistoryPage(employeeNoValue: unknown, deps: Dependencies): Promise<JobHistoryPageResult> {
  let actor: JobHistoryActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'human_resources') ||
      !actor.rights.includes('view_job_history')) return { kind: 'forbidden' };
  const employeeNo = normalizedEmployeeNo(employeeNoValue);
  if (!employeeNo) return { kind: 'not_found' };

  try {
    const employee = await deps.getEmployee(employeeNo, actor.role);
    if (!employee) return { kind: 'not_found' };
    const [records, currentPosition, jobs, departments] = await Promise.all([
      deps.listHistory(employeeNo),
      deps.getCurrentPosition(employeeNo),
      actor.rights.includes('add_job_history') || actor.rights.includes('edit_job_history') ? deps.listActiveJobs() : Promise.resolve([]),
      actor.rights.includes('add_job_history') || actor.rights.includes('edit_job_history') ? deps.listActiveDepartments() : Promise.resolve([]),
    ]);
    const current = currentPosition ? `${currentPosition.effectiveDate}\0${currentPosition.jobCode}\0${currentPosition.departmentCode ?? ''}` : null;
    return {
      kind: 'ok',
      data: {
        access: { role: actor.role, modules: actor.modules, rights: actor.rights },
        employee,
        records: records.map((record) => ({
          ...record,
          isCurrent: current !== null && `${record.effectiveDate}\0${record.jobCode}\0${record.departmentCode ?? ''}` === current,
        })),
        currentPosition,
        jobs,
        departments,
      },
    };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function loadJobHistoryNewPage(employeeNoValue: unknown, deps: Dependencies) {
  let actor: JobHistoryActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' as const }; }
  if (!actor) return { kind: 'unauthenticated' as const };
  if (actor.unavailable) return { kind: 'unavailable' as const };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'human_resources') ||
      !actor.rights.includes('add_job_history')) return { kind: 'forbidden' as const };
  const employeeNo = normalizedEmployeeNo(employeeNoValue);
  if (!employeeNo) return { kind: 'not_found' as const };

  try {
    const [employee, jobs, departments] = await Promise.all([
      deps.getEmployee(employeeNo, actor.role),
      deps.listActiveJobs(),
      deps.listActiveDepartments(),
    ]);
    if (!employee || employee.recordStatus === 'inactive') return { kind: 'not_found' as const };
    return {
      kind: 'ok' as const,
      data: { access: { role: actor.role, modules: actor.modules, rights: actor.rights }, employee, jobs, departments },
    };
  } catch {
    return { kind: 'unavailable' as const };
  }
}

export async function loadJobHistoryEditPage(
  employeeNoValue: unknown,
  jobCodeValue: unknown,
  effectiveDateValue: unknown,
  deps: Dependencies,
) {
  let actor: JobHistoryActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' as const }; }
  if (!actor) return { kind: 'unauthenticated' as const };
  if (actor.unavailable) return { kind: 'unavailable' as const };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'human_resources') ||
      !actor.rights.includes('edit_job_history')) return { kind: 'forbidden' as const };
  const employeeNo = normalizedEmployeeNo(employeeNoValue);
  const jobCode = normalizedCode(jobCodeValue, JOB_CODE);
  if (!employeeNo || !jobCode || !isValidEffectiveDate(effectiveDateValue)) return { kind: 'not_found' as const };
  const canViewHistory = actor.rights.includes('view_job_history');

  try {
    const [employee, history, editStatus, jobs, departments] = await Promise.all([
      deps.getEmployee(employeeNo, actor.role),
      canViewHistory ? deps.getHistoryForEdit(employeeNo, jobCode, effectiveDateValue) : Promise.resolve(null),
      canViewHistory ? Promise.resolve(null) : deps.getHistoryEditStatus(employeeNo, jobCode, effectiveDateValue),
      deps.listActiveJobs(),
      deps.listActiveDepartments(),
    ]);
    if (!employee) return { kind: 'not_found' as const };
    // Missing or soft-deleted rows cannot be edited by any role.
    if (canViewHistory ? (!history || history.recordStatus === 'inactive') : editStatus !== 'active') {
      return { kind: 'not_found' as const };
    }
    return {
      kind: 'ok' as const,
      data: {
        access: { role: actor.role, modules: actor.modules, rights: actor.rights },
        employee,
        ...(history ? { history } : {}),
        historyKey: { jobCode, effectiveDate: effectiveDateValue },
        jobs,
        departments,
        canViewSalary: canViewHistory,
      },
    };
  } catch {
    return { kind: 'unavailable' as const };
  }
}

export async function handleCreateHistoryRequest(request: Request, employeeNoValue: unknown, deps: Dependencies) {
  const access = await actorForWrite(request, 'add_job_history', deps);
  if ('response' in access) return access.response;
  const employeeNo = normalizedEmployeeNo(employeeNoValue);
  if (!employeeNo) return json(404, { error: 'Employee not found.' });
  const input = parseCreateInput(await readBody(request));
  if (!input) return json(400, { error: 'Enter a valid Job, Department, Effective Date, and nonnegative Salary.' });

  try {
    const [employeeActive, jobActive, departmentActive] = await Promise.all([
      deps.isEmployeeActive(employeeNo),
      deps.isJobActive(input.jobCode),
      deps.isDepartmentActive(input.departmentCode),
    ]);
    if (!employeeActive || !jobActive || !departmentActive) {
      return json(409, { code: 'INACTIVE_PARENT', message: 'Job History requires an active Employee, Job, and Department.' });
    }
    await deps.createHistory(employeeNo, input);
    return json(201, { saved: true });
  } catch (error) {
    return writeFailure(error);
  }
}

export async function handleUpdateHistoryRequest(
  request: Request,
  employeeNoValue: unknown,
  jobCodeValue: unknown,
  effectiveDateValue: unknown,
  deps: Dependencies,
) {
  const access = await actorForWrite(request, 'edit_job_history', deps);
  if ('response' in access) return access.response;
  const employeeNo = normalizedEmployeeNo(employeeNoValue);
  const jobCode = normalizedCode(jobCodeValue, JOB_CODE);
  if (!employeeNo || !jobCode || !isValidEffectiveDate(effectiveDateValue)) return json(404, { error: 'Job History record not found.' });
  const input = parseUpdateInput(await readBody(request));
  if (!input) return json(400, { error: 'Enter valid Job, Department, Effective Date, and optional Salary values.' });
  if (Object.hasOwn(input, 'salary') && !access.actor.rights.includes('view_job_history')) {
    return json(403, { error: 'You do not have permission to perform this Job History action.' });
  }

  try {
    const [employeeActive, jobActive, departmentActive] = await Promise.all([
      deps.isEmployeeActive(employeeNo),
      deps.isJobActive(input.jobCode),
      deps.isDepartmentActive(input.departmentCode),
    ]);
    if (!employeeActive || !jobActive || !departmentActive) {
      return json(409, { code: 'INACTIVE_PARENT', message: 'Job History requires an active Employee, Job, and Department.' });
    }
    // Inactive Job History records are read-only for every role: restore them first.
    if (!await deps.updateHistory(employeeNo, jobCode, effectiveDateValue, input)) {
      return json(404, { error: 'Job History record not found or inactive. Restore it before editing.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    return writeFailure(error);
  }
}

export async function handleHistoryStatusRequest(
  request: Request,
  employeeNoValue: unknown,
  jobCodeValue: unknown,
  effectiveDateValue: unknown,
  deps: Dependencies,
) {
  const access = await actorForWrite(request, null, deps);
  if ('response' in access) return access.response;
  const employeeNo = normalizedEmployeeNo(employeeNoValue);
  const jobCode = normalizedCode(jobCodeValue, JOB_CODE);
  if (!employeeNo || !jobCode || !isValidEffectiveDate(effectiveDateValue)) return json(404, { error: 'Job History record not found.' });
  const body = await readBody(request);
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isDeleted !== 'boolean') {
    return json(400, { error: 'Choose a valid Job History status action.' });
  }
  if (body.isDeleted && !access.actor.rights.includes('delete_job_history')) {
    return json(403, { error: 'You do not have permission to perform this Job History action.' });
  }
  if (!body.isDeleted && access.actor.role === 'user') {
    return json(403, { error: 'Only Admins and Superadmins can restore Job History.' });
  }

  try {
    if (!await deps.updateHistoryStatus(employeeNo, jobCode, effectiveDateValue, body.isDeleted)) {
      return json(404, { error: 'Job History record not found or its status has changed.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    return writeFailure(error);
  }
}
