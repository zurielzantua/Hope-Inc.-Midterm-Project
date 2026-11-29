import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';

export type SalesRole = 'user' | 'admin' | 'superadmin';
export type SalesStatusFilter = 'active' | 'inactive' | 'all';
export type SalesActor = { userId: string; role: string; modules: ErpModule[]; rights: string[]; unavailable: boolean };
export type SalesCustomerOption = { customerNo: string; name: string | null };
export type SalesEmployeeOption = { employeeNo: string; firstName: string | null; lastName: string | null };
export type SalesListRow = {
  transactionNo: string;
  salesDate: string | null;
  customerNo: string | null;
  customerName: string | null;
  employeeNo: string | null;
  employeeName: string | null;
  totalAmount: string | null;
  unpricedLineCount: number;
  recordStatus?: 'active' | 'inactive';
  stamp?: string | null;
};

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<SalesActor | null>;
  listSales: (params: { status: SalesStatusFilter; search: string }) => Promise<SalesListRow[]>;
  listCustomers: () => Promise<SalesCustomerOption[]>;
  listEligibleEmployees: () => Promise<SalesEmployeeOption[]>;
  isCustomerActive: (customerNo: string) => Promise<boolean>;
  isEmployeeEligible: (employeeNo: string) => Promise<boolean>;
  createSale: (input: { salesDate: string; customerNo: string; employeeNo: string }) => Promise<string>;
  updateSaleStatus: (transactionNo: string, isDeleted: boolean) => Promise<boolean>;
};

const CUSTOMER_NO = /^[A-Z0-9-]{1,5}$/;
const EMPLOYEE_NO = /^[A-Z0-9-]{1,5}$/;
const TRANSACTION_NO = /^TR\d{6}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const roles = new Set<SalesRole>(['user', 'admin', 'superadmin']);
const statuses = new Set<SalesStatusFilter>(['active', 'inactive', 'all']);

const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidSalesDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function normalizedCode(value: unknown, pattern: RegExp) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return pattern.test(normalized) ? normalized : null;
}

function validRole(role: string): role is SalesRole {
  return roles.has(role as SalesRole);
}

export function salesSearchFilter(search: string) {
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  const literal = pattern.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
  return ['transno', 'custno', 'empno'].map((column) => `${column}.ilike."${literal}"`).join(',');
}

export type SalesListResult =
  | { kind: 'ok'; access: { role: SalesRole; modules: ErpModule[]; rights: string[] }; filters: { search: string; status: SalesStatusFilter }; sales: SalesListRow[] }
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'invalid'; access: { role: SalesRole; modules: ErpModule[]; rights: string[] }; message: string }
  | { kind: 'unavailable' };

export async function loadSalesList(
  params: { search?: unknown; status?: unknown },
  deps: Dependencies,
): Promise<SalesListResult> {
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales')) return { kind: 'forbidden' };

  const role = actor.role as SalesRole;
  const access = { role, modules: actor.modules, rights: actor.rights };
  if (params.search !== undefined && typeof params.search !== 'string') {
    return { kind: 'invalid', access, message: 'Enter a valid Sales search.' };
  }
  if (params.status !== undefined && (typeof params.status !== 'string' || !statuses.has(params.status as SalesStatusFilter))) {
    return { kind: 'invalid', access, message: 'Choose a valid Sales record status.' };
  }
  const search = (params.search ?? '').trim();
  if (search.length > 100 || /[\u0000-\u001f\u007f]/.test(search)) {
    return { kind: 'invalid', access, message: 'Search must be 100 characters or fewer.' };
  }
  const status = role === 'user' ? 'active' : (params.status as SalesStatusFilter | undefined) ?? 'all';
  try {
    const sales = await deps.listSales({ search, status });
    return { kind: 'ok', access, filters: { search, status }, sales };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function handleSalesListRequest(request: Request, deps: Dependencies) {
  let params: URLSearchParams;
  try { params = new URL(request.url).searchParams; }
  catch { return json(400, { error: 'Enter valid Sales list filters.' }); }
  const searches = params.getAll('q');
  const statusValues = params.getAll('status');
  const result = await loadSalesList({
    search: searches.length > 1 ? searches : searches[0],
    status: statusValues.length > 1 ? statusValues : statusValues[0],
  }, deps);
  if (result.kind === 'unauthenticated') return json(401, { error: 'Sign in to continue.' });
  if (result.kind === 'forbidden') return json(403, { error: 'You do not have access to Sales.' });
  if (result.kind === 'invalid') return json(400, { error: result.message });
  if (result.kind === 'unavailable') return json(503, { error: 'Sales records are temporarily unavailable.' });
  return json(200, { sales: result.sales });
}

export async function loadNewSalePage(deps: Dependencies) {
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' as const }; }
  if (!actor) return { kind: 'unauthenticated' as const };
  if (actor.unavailable) return { kind: 'unavailable' as const };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales') || !actor.rights.includes('add_sale')) {
    return { kind: 'forbidden' as const };
  }
  try {
    const [customers, employees] = await Promise.all([deps.listCustomers(), deps.listEligibleEmployees()]);
    return { kind: 'ok' as const, access: { role: actor.role as SalesRole, modules: actor.modules, rights: actor.rights }, customers, employees };
  } catch {
    return { kind: 'unavailable' as const };
  }
}

async function requestActor(request: Request, deps: Dependencies) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return { response: json(403, { error: 'Request not allowed.' }) };
  }
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Sales is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (actor.unavailable) return { response: json(503, { error: 'Sales is temporarily unavailable.' }) };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales') || !actor.rights.includes('add_sale')) {
    return { response: json(403, { error: 'You do not have permission to add a Sale.' }) };
  }
  return { actor };
}

async function readBody(request: Request) {
  try { return await request.json(); }
  catch { return null; }
}

function parseSaleHeader(value: unknown) {
  if (!isRecord(value) || Object.keys(value).length !== 3 ||
      ['salesDate', 'customerNo', 'employeeNo'].some((key) => !Object.hasOwn(value, key))) return null;
  const salesDate = isValidSalesDate(value.salesDate) ? value.salesDate : null;
  const customerNo = normalizedCode(value.customerNo, CUSTOMER_NO);
  const employeeNo = normalizedCode(value.employeeNo, EMPLOYEE_NO);
  if (!salesDate || !customerNo || !employeeNo) return null;
  return { salesDate, customerNo, employeeNo };
}

export async function handleCreateSaleRequest(request: Request, deps: Dependencies) {
  const auth = await requestActor(request, deps);
  if ('response' in auth) return auth.response;
  const input = parseSaleHeader(await readBody(request));
  if (!input) return json(400, { error: 'Choose a valid Sales Date, active Customer, and eligible Employee.' });

  try {
    const [customerActive, employeeEligible] = await Promise.all([
      deps.isCustomerActive(input.customerNo),
      deps.isEmployeeEligible(input.employeeNo),
    ]);
    if (!customerActive || !employeeEligible) {
      return json(404, { error: 'Choose an active Customer and an eligible Employee.' });
    }
    const transactionNo = await deps.createSale(input);
    return json(201, { saved: true, transactionNo });
  } catch (error) {
    if (isRecord(error) && error.code === '23503') return json(400, { error: 'The selected Customer or Employee is unavailable.' });
    if (isRecord(error) && error.code === '23505') return json(409, { error: 'The Sales transaction number could not be allocated. Try again.' });
    if (isRecord(error) && error.code === '23514' && error.message === 'active_parent_required') {
      return json(409, { error: 'The selected Employee is no longer eligible for a new Sale.' });
    }
    return json(503, { error: 'Sale could not be created. Try again or contact an administrator.' });
  }
}

export async function handleSaleStatusRequest(request: Request, transactionNoValue: unknown, deps: Dependencies) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return json(403, { error: 'Request not allowed.' });
  }
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return json(503, { error: 'Sales is temporarily unavailable.' }); }
  if (!actor) return json(401, { error: 'Sign in to continue.' });
  if (actor.unavailable) return json(503, { error: 'Sales is temporarily unavailable.' });
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales')) {
    return json(403, { error: 'You do not have access to Sales.' });
  }
  const transactionNo = normalizedCode(transactionNoValue, TRANSACTION_NO);
  if (!transactionNo) return json(404, { error: 'Sale not found.' });
  const body = await readBody(request);
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isDeleted !== 'boolean') {
    return json(400, { error: 'Choose a valid Sale status action.' });
  }
  if (body.isDeleted && !actor.rights.includes('delete_sale')) {
    return json(403, { error: 'You do not have permission to delete a Sale.' });
  }
  if (!body.isDeleted && actor.role === 'user') {
    return json(403, { error: 'Only Admins and Superadmins can restore Sales.' });
  }
  try {
    if (!await deps.updateSaleStatus(transactionNo, body.isDeleted)) {
      return json(404, { error: 'Sale not found or its status has changed. Refresh the list.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    if (isRecord(error) && error.code === 'P0001' && typeof error.message === 'string' &&
        /^Cannot delete sales row: \d+ active related record\(s\) still exist\.$/.test(error.message)) {
      return json(409, {
        code: 'ACTIVE_DEPENDENTS',
        message: 'This Sale has active Detail lines or Payments and cannot be deactivated.',
      });
    }
    if (isRecord(error) && error.code === '23514' && error.message === 'active_parent_required') {
      return json(409, { error: 'Restore the active Customer before restoring this Sale.' });
    }
    return json(503, { error: 'Sale status could not be changed. Try again or contact an administrator.' });
  }
}
