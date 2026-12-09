import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';

export type EmployeeInput = {
  employeeNo: string;
  firstName: string;
  lastName: string;
  gender: 'M' | 'F';
  birthDate?: string | null;
  hireDate: string;
  separationDate: string | null;
};
export type EmployeeEditInput = Omit<EmployeeInput, 'employeeNo'>;
export type EmployeeMutationActor = { userId: string; role: string; modules: ErpModule[]; rights: string[] };

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<EmployeeMutationActor | null>;
  createEmployee: (input: EmployeeInput) => Promise<void>;
  updateEmployee: (employeeNo: string, input: EmployeeEditInput, role: string) => Promise<boolean>;
  updateEmployeeStatus: (employeeNo: string, isDeleted: boolean) => Promise<boolean>;
};

const EMPLOYEE_NO = /^[A-Z0-9-]{1,5}$/;
export const SEPARATION_BEFORE_HIRE_MESSAGE = 'Separation date cannot be before the hire date.';
export const BIRTH_AFTER_HIRE_MESSAGE = 'Birth date cannot be after the hire date.';
const GENDERS = new Set(['M', 'F']);
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 &&
    Array.from(value.trim()).length <= 15 && !/[\u0000-\u001f\u007f]/.test(value);
}

function normalizedDate(value: unknown, optional: boolean): string | null | undefined {
  if (optional && (value === null || value === '')) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return undefined;
  return value;
}

// Returns the parsed input, null for malformed input, or a specific date-order message (guide §4.2).
function parseEmployee(value: unknown, includeEmployeeNo: boolean, canManageBirthDate: boolean): EmployeeInput | EmployeeEditInput | string | null {
  if (!isRecord(value)) return null;
  const keys = [
    ...(includeEmployeeNo ? ['employeeNo'] : []),
    'firstName', 'lastName', 'gender', ...(canManageBirthDate ? ['birthDate'] : []), 'hireDate', 'separationDate',
  ];
  if (Object.keys(value).length !== keys.length || keys.some((key) => !Object.hasOwn(value, key))) return null;
  if (!validName(value.firstName) || !validName(value.lastName) ||
      typeof value.gender !== 'string' || !GENDERS.has(value.gender)) return null;

  const hireDate = normalizedDate(value.hireDate, false);
  const separationDate = normalizedDate(value.separationDate, true);
  const birthDate = canManageBirthDate ? normalizedDate(value.birthDate, true) : null;
  if (!hireDate || separationDate === undefined || birthDate === undefined) return null;

  const details: EmployeeEditInput = {
    firstName: value.firstName.trim(),
    lastName: value.lastName.trim(),
    gender: value.gender as EmployeeInput['gender'],
    hireDate,
    separationDate,
    ...(canManageBirthDate ? { birthDate } : {}),
  };
  let parsed: EmployeeInput | EmployeeEditInput = details;
  if (includeEmployeeNo) {
    if (typeof value.employeeNo !== 'string') return null;
    const employeeNo = value.employeeNo.trim().toUpperCase();
    if (!EMPLOYEE_NO.test(employeeNo)) return null;
    parsed = { employeeNo, ...details };
  }
  if (separationDate !== null && separationDate < hireDate) return SEPARATION_BEFORE_HIRE_MESSAGE;
  if (birthDate !== null && birthDate > hireDate) return BIRTH_AFTER_HIRE_MESSAGE;
  return parsed;
}

function duplicateEmployee(error: unknown) {
  return isRecord(error) && error.code === '23505';
}

async function authorizedActor(
  request: Request,
  requiredRight: 'add_employee' | 'edit_employee' | null,
  deps: Dependencies,
) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return { response: json(403, { error: 'Request not allowed.' }) };
  }
  let actor: EmployeeMutationActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Human Resources is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (!['user', 'admin', 'superadmin'].includes(actor.role) ||
      !actor.modules.some(({ code }) => code === 'human_resources') ||
      (requiredRight !== null && !actor.rights.includes(requiredRight))) {
    return { response: json(403, { error: 'You do not have permission to perform this Employee action.' }) };
  }
  return { actor };
}

function blockedByActiveDependents(error: unknown) {
  return isRecord(error) && error.code === 'P0001' && typeof error.message === 'string' &&
    /^Cannot delete employee row: \d+ active related record\(s\) still exist\.$/.test(error.message);
}

async function readBody(request: Request) {
  try { return await request.json(); }
  catch { return null; }
}

export async function handleCreateEmployeeRequest(request: Request, deps: Dependencies) {
  const access = await authorizedActor(request, 'add_employee', deps);
  if ('response' in access) return access.response;
  const canManageBirthDate = access.actor.role === 'admin' || access.actor.role === 'superadmin';
  const input = parseEmployee(await readBody(request), true, canManageBirthDate);
  if (typeof input === 'string') return json(400, { error: input });
  if (!input) return json(400, { error: 'Enter a valid employee number, name, gender, and dates.' });
  try {
    await deps.createEmployee(input as EmployeeInput);
    return json(201, { saved: true });
  } catch (error) {
    if (duplicateEmployee(error)) return json(409, { error: 'That employee number is already in use.' });
    return json(503, { error: 'Employee could not be saved. Try again or contact an administrator.' });
  }
}

export async function handleUpdateEmployeeRequest(request: Request, employeeNo: string, deps: Dependencies) {
  const access = await authorizedActor(request, 'edit_employee', deps);
  if ('response' in access) return access.response;
  const normalizedNo = typeof employeeNo === 'string' ? employeeNo.trim().toUpperCase() : '';
  if (!EMPLOYEE_NO.test(normalizedNo)) return json(404, { error: 'Employee not found.' });
  const canManageBirthDate = access.actor.role === 'admin' || access.actor.role === 'superadmin';
  const input = parseEmployee(await readBody(request), false, canManageBirthDate);
  if (typeof input === 'string') return json(400, { error: input });
  if (!input) return json(400, { error: 'Enter valid employee details and dates.' });
  try {
    // Inactive employees are read-only for every role: restore them first.
    if (!await deps.updateEmployee(normalizedNo, input as EmployeeEditInput, access.actor.role)) {
      return json(404, { error: 'Employee not found or inactive. Restore it before editing.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    if (duplicateEmployee(error)) return json(409, { error: 'The employee update conflicts with an existing record.' });
    return json(503, { error: 'Employee could not be saved. Try again or contact an administrator.' });
  }
}

export async function handleEmployeeStatusRequest(request: Request, employeeNo: string, deps: Dependencies) {
  const access = await authorizedActor(request, null, deps);
  if ('response' in access) return access.response;
  const normalizedNo = typeof employeeNo === 'string' ? employeeNo.trim().toUpperCase() : '';
  if (!EMPLOYEE_NO.test(normalizedNo)) return json(404, { error: 'Employee not found.' });
  const body = await readBody(request);
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isDeleted !== 'boolean') {
    return json(400, { error: 'Choose a valid Employee status action.' });
  }
  if (body.isDeleted && !access.actor.rights.includes('delete_employee')) {
    return json(403, { error: 'You do not have permission to perform this Employee action.' });
  }
  if (!body.isDeleted && access.actor.role === 'user') {
    return json(403, { error: 'Only Admins and Superadmins can restore employees.' });
  }

  try {
    if (!await deps.updateEmployeeStatus(normalizedNo, body.isDeleted)) {
      return json(404, { error: 'Employee not found or its status has changed. Refresh the list.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    if (blockedByActiveDependents(error)) {
      return json(409, {
        code: 'ACTIVE_DEPENDENTS',
        message: 'This employee has active Job History or Sales records and cannot be deactivated.',
      });
    }
    return json(503, { error: 'Employee status could not be changed. Try again or contact an administrator.' });
  }
}
