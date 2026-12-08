import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';

export type SalesRole = 'user' | 'admin' | 'superadmin';
export type SalesStatusFilter = 'active' | 'inactive' | 'all';
export type SalesActor = { userId: string; role: string; modules: ErpModule[]; rights: string[]; unavailable: boolean };
export type SalesCustomerOption = { customerNo: string; name: string | null };
export type SalesEmployeeOption = {
  employeeNo: string;
  firstName: string | null;
  lastName: string | null;
  hireDate?: string | null;
  separationDate?: string | null;
};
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
export type SalesEditRecord = {
  transactionNo: string;
  salesDate: string;
  customerNo: string | null;
  employeeNo: string | null;
};

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<SalesActor | null>;
  listSales: (params: { status: SalesStatusFilter; search: string }) => Promise<SalesListRow[]>;
  countSales?: (params: { search: string }) => Promise<{ active: number; inactive: number }>;
  listCustomers: (requiredRight?: string) => Promise<SalesCustomerOption[]>;
  listEligibleEmployees: (requiredRight?: string) => Promise<SalesEmployeeOption[]>;
  getSaleForEdit: (transactionNo: string) => Promise<SalesEditRecord | null>;
  isCustomerActive: (customerNo: string, requiredRight?: string) => Promise<boolean>;
  /** True when the active (not deleted) Employee is employed on salesDate (see isEmployedOn). */
  isEmployeeEligible: (employeeNo: string, salesDate: string, requiredRight?: string) => Promise<boolean>;
  createSale: (input: { salesDate: string; customerNo: string; employeeNo: string }) => Promise<string>;
  updateSaleStatus: (transactionNo: string, isDeleted: boolean) => Promise<boolean>;
  updateSale: (transactionNo: string, input: { salesDate: string; customerNo: string; employeeNo: string }) => Promise<boolean>;
  /** S4-DEV-03: earliest active Payment of the Sale; a header edit may not move the Sales Date past it. */
  getEarliestActivePayment?: (transactionNo: string) => Promise<SalePaymentLimit | null>;
};

export type SalePaymentLimit = { receiptNo: string; paymentDate: string };

/**
 * Payment date cannot be before the Sales Date (S4-DEV-03), so a Sales Date edit cannot move past the
 * earliest active Payment. Payments are manager-only, so only Admins/Superadmins see the OR number.
 */
export function salesDateAfterPaymentMessage(payment: SalePaymentLimit, showReceipt: boolean) {
  return `The Sales Date cannot be later than an existing Payment (${showReceipt ? `${payment.receiptNo}, ` : ''}${payment.paymentDate}).`;
}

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

/** A salesperson must be employed on the Sales Date: hired on or before it and not separated before it. */
export function isEmployedOn(employee: { hireDate?: string | null; separationDate?: string | null }, salesDate: string) {
  if (!isValidSalesDate(salesDate) || !employee.hireDate || employee.hireDate > salesDate) return false;
  return !employee.separationDate || employee.separationDate >= salesDate;
}

export const SALESPERSON_NOT_EMPLOYED_MESSAGE = 'The selected Salesperson was not employed on the Sales Date. Choose an Employee employed on that date.';

function normalizedCode(value: unknown, pattern: RegExp) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return pattern.test(normalized) ? normalized : null;
}

function validRole(role: string): role is SalesRole {
  return roles.has(role as SalesRole);
}

export type SalesSearchMatches = { customerNos?: string[]; employeeNos?: string[] };
export type SalesStatusCounts = { active: number; inactive: number; all: number };

/** Quoted PostgREST ilike literal: LIKE wildcards and quotes are escaped so user text cannot alter the filter. */
function ilikeLiteral(search: string) {
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  return `"${pattern.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}

function quotedValue(value: string) {
  return `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}

/**
 * Sales search: transaction, customer and employee numbers, plus the Sales whose
 * customer or salesperson name matched (resolved server-side into code lists).
 */
export function salesSearchFilter(search: string, matches: SalesSearchMatches = {}) {
  const literal = ilikeLiteral(search);
  const filters = ['transno', 'custno', 'empno'].map((column) => `${column}.ilike.${literal}`);
  if (matches.customerNos?.length) filters.push(`custno.in.(${matches.customerNos.map(quotedValue).join(',')})`);
  if (matches.employeeNos?.length) filters.push(`empno.in.(${matches.employeeNos.map(quotedValue).join(',')})`);
  return filters.join(',');
}

export function customerNameSearchFilter(search: string) {
  return `custname.ilike.${ilikeLiteral(search)}`;
}

export function employeeNameSearchFilter(search: string) {
  const filters = ['firstname', 'lastname'].map((column) => `${column}.ilike.${ilikeLiteral(search)}`);
  const parts = search.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    filters.push(`and(firstname.ilike.${ilikeLiteral(parts[0])},lastname.ilike.${ilikeLiteral(parts.slice(1).join(' '))})`);
  }
  return filters.join(',');
}

export type SalesListResult =
  | { kind: 'ok'; access: { role: SalesRole; modules: ErpModule[]; rights: string[] }; filters: { search: string; status: SalesStatusFilter }; sales: SalesListRow[]; counts?: SalesStatusCounts }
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
    const [sales, counted] = await Promise.all([
      deps.listSales({ search, status }),
      role !== 'user' && deps.countSales ? deps.countSales({ search }) : Promise.resolve(null),
    ]);
    if (!counted) return { kind: 'ok', access, filters: { search, status }, sales };
    const counts = { active: counted.active, inactive: counted.inactive, all: counted.active + counted.inactive };
    return { kind: 'ok', access, filters: { search, status }, sales, counts };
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
  return json(200, { sales: result.sales, ...(result.counts ? { counts: result.counts } : {}) });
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

export async function loadSaleEditPage(transactionNoValue: unknown, deps: Dependencies) {
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' as const }; }
  if (!actor) return { kind: 'unauthenticated' as const };
  if (actor.unavailable) return { kind: 'unavailable' as const };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales') || !actor.rights.includes('edit_sale')) {
    return { kind: 'forbidden' as const };
  }
  if (typeof transactionNoValue !== 'string' || !/^TR\d{6}$/.test(transactionNoValue)) {
    return { kind: 'not-found' as const };
  }
  try {
    const sale = await deps.getSaleForEdit(transactionNoValue);
    if (!sale) return { kind: 'not-found' as const };
    const [customers, employees, earliestPayment] = await Promise.all([
      deps.listCustomers('edit_sale'),
      deps.listEligibleEmployees('edit_sale'),
      deps.getEarliestActivePayment ? deps.getEarliestActivePayment(sale.transactionNo) : Promise.resolve(null),
    ]);
    const isManager = actor.role === 'admin' || actor.role === 'superadmin';
    return {
      kind: 'ok' as const,
      access: { role: actor.role as SalesRole, modules: actor.modules, rights: actor.rights },
      sale,
      customers,
      employees,
      // Latest Sales Date allowed by the earliest active Payment (form hint; the server re-checks).
      salesDateLimit: earliestPayment
        ? { maxDate: earliestPayment.paymentDate, message: salesDateAfterPaymentMessage(earliestPayment, isManager) }
        : null,
    };
  } catch {
    return { kind: 'unavailable' as const };
  }
}

async function requestActor(request: Request, deps: Dependencies, requiredRight = 'add_sale') {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return { response: json(403, { error: 'Request not allowed.' }) };
  }
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Sales is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (actor.unavailable) return { response: json(503, { error: 'Sales is temporarily unavailable.' }) };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales') || !actor.rights.includes(requiredRight)) {
    const action = requiredRight === 'edit_sale' ? 'edit' : 'add';
    return { response: json(403, { error: `You do not have permission to ${action} a Sale.` }) };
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
      deps.isEmployeeEligible(input.employeeNo, input.salesDate),
    ]);
    if (!customerActive) return json(404, { error: 'Choose an active Customer and an eligible Employee.' });
    if (!employeeEligible) return json(404, { error: SALESPERSON_NOT_EMPLOYED_MESSAGE });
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

export async function handleUpdateSaleRequest(request: Request, transactionNo: unknown, deps: Dependencies) {
  const auth = await requestActor(request, deps, 'edit_sale');
  if ('response' in auth) return auth.response;
  if (typeof transactionNo !== 'string' || !/^TR\d{6}$/.test(transactionNo)) {
    return json(400, { error: 'Enter a valid transaction number.' });
  }
  const input = parseSaleHeader(await readBody(request));
  if (!input) return json(400, { error: 'Choose a valid Sales Date, active Customer, and eligible Employee.' });

  try {
    const currentSale = await deps.getSaleForEdit(transactionNo);
    if (!currentSale) return json(404, { error: 'The active Sale could not be found.' });
    const [customerActive, employeeEligible] = await Promise.all([
      input.customerNo === currentSale.customerNo
        ? Promise.resolve(true)
        : deps.isCustomerActive(input.customerNo, 'edit_sale'),
      // An untouched header keeps its salesperson; a new salesperson or a new date must satisfy the employment rule.
      input.employeeNo === currentSale.employeeNo && input.salesDate === currentSale.salesDate
        ? Promise.resolve(true)
        : deps.isEmployeeEligible(input.employeeNo, input.salesDate, 'edit_sale'),
    ]);
    if (!customerActive) return json(404, { error: 'Choose an active Customer and an eligible Employee.' });
    if (!employeeEligible) return json(404, { error: SALESPERSON_NOT_EMPLOYED_MESSAGE });
    if (input.salesDate !== currentSale.salesDate && deps.getEarliestActivePayment) {
      const payment = await deps.getEarliestActivePayment(transactionNo);
      if (payment && input.salesDate > payment.paymentDate) {
        const isManager = auth.actor.role === 'admin' || auth.actor.role === 'superadmin';
        return json(409, { error: salesDateAfterPaymentMessage(payment, isManager) });
      }
    }
    if (!await deps.updateSale(transactionNo, input)) {
      return json(404, { error: 'The active Sale could not be found.' });
    }
    return json(200, { saved: true, transactionNo });
  } catch (error) {
    if (isRecord(error) && error.code === '23514' && error.message === 'sale_detail_price_not_available') {
      return json(409, { error: 'The Sales Date cannot be changed because at least one line has no eligible Price History price. No changes were saved.' });
    }
    if (isRecord(error) && error.code === '23514' && error.message === 'active_parent_required') {
      return json(409, { error: 'The selected Customer or Employee is no longer eligible. Refresh and choose an active record.' });
    }
    if (isRecord(error) && error.code === '23503') {
      return json(400, { error: 'The selected Customer or Employee is unavailable.' });
    }
    return json(503, { error: 'Sale could not be updated. Try again or contact an administrator.' });
  }
}
