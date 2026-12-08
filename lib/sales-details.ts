import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';
import type { SalesActor, SalesListRow, SalesRole } from '@/lib/sales';

export type SaleProductOption = { productCode: string; description: string | null; unit: string | null; unitPrice: string | null };
export type SalesDetailRow = {
  productCode: string;
  description: string | null;
  quantity: string | null;
  unitPrice: string | null;
  lineTotal: string | null;
  recordStatus?: 'active' | 'inactive';
  stamp?: string | null;
};
export type SalesDetailInput = { productCode: string; quantity: string };
export type SalesDetailActor = SalesActor;

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<SalesDetailActor | null>;
  getSale: (transactionNo: string, role: SalesRole) => Promise<SalesListRow | null>;
  listDetails: (transactionNo: string, role: SalesRole) => Promise<SalesDetailRow[]>;
  listProductsAsOf: (salesDate: string) => Promise<SaleProductOption[]>;
  getDetailForEdit: (transactionNo: string, productCode: string, role: SalesRole) => Promise<SalesDetailRow | null>;
  isSaleActive: (transactionNo: string) => Promise<boolean>;
  isProductActive: (productCode: string) => Promise<boolean>;
  getPriceAsOf: (productCode: string, salesDate: string) => Promise<string | null>;
  createDetail: (transactionNo: string, input: SalesDetailInput) => Promise<void>;
  updateDetail: (transactionNo: string, oldProductCode: string, input: SalesDetailInput, role: SalesRole) => Promise<boolean>;
  updateDetailStatus: (transactionNo: string, productCode: string, isDeleted: boolean) => Promise<boolean>;
};

const TRANSACTION_NO = /^TR\d{6}$/;
const PRODUCT_CODE = /^[A-Z0-9]{6}$/;
const roles = new Set<SalesRole>(['user', 'admin', 'superadmin']);
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validRole(role: string): role is SalesRole {
  return roles.has(role as SalesRole);
}

async function readBody(request: Request) {
  try { return await request.json(); }
  catch { return null; }
}

function normalizedTransactionNo(value: unknown) {
  return typeof value === 'string' && TRANSACTION_NO.test(value.trim().toUpperCase())
    ? value.trim().toUpperCase()
    : null;
}

function normalizedProductCode(value: unknown) {
  return typeof value === 'string' && PRODUCT_CODE.test(value.trim().toUpperCase())
    ? value.trim().toUpperCase()
    : null;
}

export function normalizeSaleQuantity(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length > 11 || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [rawWhole, fraction = ''] = value.trim().split('.');
  const whole = rawWhole.replace(/^0+(?=\d)/, '');
  if (whole.length > 8 || (whole === '0' && Number(fraction) === 0)) return null;
  return `${whole}.${fraction.padEnd(2, '0')}`;
}

function parseInput(value: unknown): SalesDetailInput | null {
  if (!isRecord(value) || Object.keys(value).length !== 2 ||
      !Object.hasOwn(value, 'productCode') || !Object.hasOwn(value, 'quantity')) return null;
  const productCode = normalizedProductCode(value.productCode);
  const quantity = normalizeSaleQuantity(value.quantity);
  return productCode && quantity ? { productCode, quantity } : null;
}

function activeParentError(error: unknown) {
  return isRecord(error) && error.code === '23514' && error.message === 'active_parent_required';
}

function writeFailure(error: unknown) {
  if (isRecord(error) && error.code === '23505') return json(409, { error: 'That product already has a line on this Sale.' });
  if (activeParentError(error)) return json(409, { error: 'Sale Detail requires an active Sale and Product.' });
  if (isRecord(error) && error.code === '23514' && error.message === 'sale_detail_price_not_available') {
    return json(409, { code: 'NO_EFFECTIVE_PRICE', message: 'The selected Product has no active price effective on the Sales Date.' });
  }
  if (isRecord(error) && (error.code === '23503' || error.code === '23514')) {
    return json(400, { error: 'Choose an active Product and enter a positive Quantity.' });
  }
  return json(503, { error: 'Sale Detail could not be saved. Try again or contact an administrator.' });
}

async function actorWithRight(deps: Dependencies, right: 'view_sale_detail' | 'add_sale_detail' | 'edit_sale_detail' | 'delete_sale_detail' | null) {
  let actor: SalesDetailActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Sales is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (actor.unavailable) return { response: json(503, { error: 'Sales is temporarily unavailable.' }) };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales') ||
      (right !== null && !actor.rights.includes(right))) {
    return { response: json(403, { error: 'You do not have permission to perform this Sale Detail action.' }) };
  }
  return { actor: { ...actor, role: actor.role } };
}

async function authorizedActor(request: Request, right: 'add_sale_detail' | 'edit_sale_detail', deps: Dependencies) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return { response: json(403, { error: 'Request not allowed.' }) };
  }
  return actorWithRight(deps, right);
}

type SalesDetailAccess = { role: SalesRole; modules: ErpModule[]; rights: string[] };
export type SaleDetailStatusFilter = 'active' | 'inactive' | 'all';
export type SaleDetailStatusCounts = { active: number; inactive: number; all: number };
type SalesDetailPageData = {
  access: SalesDetailAccess;
  sale: SalesListRow;
  details: SalesDetailRow[];
  products: SaleProductOption[];
  status: SaleDetailStatusFilter;
  counts?: SaleDetailStatusCounts;
};

const detailStatuses = new Set<SaleDetailStatusFilter>(['active', 'inactive', 'all']);

/**
 * Admin/Superadmin Active / Inactive / All tabs for Sale Detail lines (guide Fig. 9 callout 1,
 * prototype Sale Details dialog). Users only ever receive active lines, so they get no counts.
 */
export function filterSaleDetailsByStatus(details: SalesDetailRow[], role: SalesRole, statusValue: unknown) {
  if (role === 'user') return { status: 'active' as const, details: details.filter((row) => row.recordStatus !== 'inactive') };
  const status: SaleDetailStatusFilter = typeof statusValue === 'string' && detailStatuses.has(statusValue as SaleDetailStatusFilter)
    ? statusValue as SaleDetailStatusFilter : 'all';
  const inactive = details.filter((row) => row.recordStatus === 'inactive').length;
  const counts = { active: details.length - inactive, inactive, all: details.length };
  const rows = status === 'all' ? details
    : details.filter((row) => (row.recordStatus === 'inactive') === (status === 'inactive'));
  return { status, counts, details: rows };
}

export async function loadSalesDetailPage(transactionNoValue: unknown, deps: Dependencies, params: { status?: unknown } = {}) {
  let actor: SalesDetailActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' as const }; }
  if (!actor) return { kind: 'unauthenticated' as const };
  if (actor.unavailable) return { kind: 'unavailable' as const };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales')) return { kind: 'forbidden' as const };
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  if (!transactionNo) return { kind: 'not_found' as const };
  const canView = actor.rights.includes('view_sale_detail');
  const canAdd = actor.rights.includes('add_sale_detail');
  if (!canView && !canAdd) return { kind: 'forbidden' as const };

  try {
    const sale = await deps.getSale(transactionNo, actor.role);
    if (!sale) return { kind: 'not_found' as const };
    const saleIsActive = sale.recordStatus !== 'inactive';
    const [details, products] = await Promise.all([
      canView ? deps.listDetails(transactionNo, actor.role) : Promise.resolve([]),
      saleIsActive && (canAdd || actor.rights.includes('edit_sale_detail')) && sale.salesDate
        ? deps.listProductsAsOf(sale.salesDate)
        : Promise.resolve([]),
    ]);
    const access: SalesDetailAccess = { role: actor.role, modules: actor.modules, rights: actor.rights };
    const filtered = filterSaleDetailsByStatus(details, actor.role, params.status);
    const data: SalesDetailPageData = { access, sale, details: filtered.details, products, status: filtered.status };
    if (canView && 'counts' in filtered) data.counts = filtered.counts;
    return { kind: 'ok' as const, data };
  } catch {
    return { kind: 'unavailable' as const };
  }
}

export async function loadEditSalesDetailPage(transactionNoValue: unknown, productCodeValue: unknown, deps: Dependencies) {
  let actor: SalesDetailActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' as const }; }
  if (!actor) return { kind: 'unauthenticated' as const };
  if (actor.unavailable) return { kind: 'unavailable' as const };
  if (!validRole(actor.role) || !actor.modules.some(({ code }) => code === 'sales') ||
      !actor.rights.includes('view_sale_detail') || !actor.rights.includes('edit_sale_detail')) return { kind: 'forbidden' as const };
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  const productCode = normalizedProductCode(productCodeValue);
  if (!transactionNo || !productCode) return { kind: 'not_found' as const };

  try {
    const sale = await deps.getSale(transactionNo, actor.role);
    if (!sale || sale.recordStatus === 'inactive' || !sale.salesDate) return { kind: 'not_found' as const };
    const [detail, products] = await Promise.all([
      deps.getDetailForEdit(transactionNo, productCode, actor.role),
      deps.listProductsAsOf(sale.salesDate),
    ]);
    if (!detail) return { kind: 'not_found' as const };
    return { kind: 'ok' as const, data: { access: { role: actor.role, modules: actor.modules, rights: actor.rights }, sale, detail, products } };
  } catch {
    return { kind: 'unavailable' as const };
  }
}

export async function handleListSalesDetailsRequest(_request: Request, transactionNoValue: unknown, deps: Dependencies) {
  const access = await actorWithRight(deps, 'view_sale_detail');
  if ('response' in access) return access.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  if (!transactionNo) return json(404, { error: 'Sale not found.' });
  try {
    const sale = await deps.getSale(transactionNo, access.actor.role);
    if (!sale) return json(404, { error: 'Sale not found.' });
    const details = await deps.listDetails(transactionNo, access.actor.role);
    return json(200, { details });
  } catch {
    return json(503, { error: 'Sale Detail is temporarily unavailable.' });
  }
}

export async function handleCreateSalesDetailRequest(request: Request, transactionNoValue: unknown, deps: Dependencies) {
  const access = await authorizedActor(request, 'add_sale_detail', deps);
  if ('response' in access) return access.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  if (!transactionNo) return json(404, { error: 'Sale not found.' });
  const input = parseInput(await readBody(request));
  if (!input) return json(400, { error: 'Choose an active Product and enter a positive Quantity.' });
  try {
    const sale = await deps.getSale(transactionNo, access.actor.role);
    if (!sale) return json(404, { error: 'Sale not found.' });
    if (sale.recordStatus === 'inactive' || !sale.salesDate || !await deps.isSaleActive(transactionNo)) {
      return json(404, { error: 'Sale is inactive or unavailable.' });
    }
    if (!await deps.isProductActive(input.productCode)) return json(404, { error: 'Product is inactive or unavailable.' });
    if (!await deps.getPriceAsOf(input.productCode, sale.salesDate)) {
      return json(409, { code: 'NO_EFFECTIVE_PRICE', message: 'The selected Product has no active price effective on the Sales Date.' });
    }
    await deps.createDetail(transactionNo, input);
    return json(201, { saved: true });
  } catch (error) {
    return writeFailure(error);
  }
}

export async function handleUpdateSalesDetailRequest(
  request: Request,
  transactionNoValue: unknown,
  oldProductCodeValue: unknown,
  deps: Dependencies,
) {
  const access = await authorizedActor(request, 'edit_sale_detail', deps);
  if ('response' in access) return access.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  const oldProductCode = normalizedProductCode(oldProductCodeValue);
  if (!transactionNo || !oldProductCode) return json(404, { error: 'Sale Detail line not found.' });
  const input = parseInput(await readBody(request));
  if (!input) return json(400, { error: 'Choose an active Product and enter a positive Quantity.' });
  try {
    const sale = await deps.getSale(transactionNo, access.actor.role);
    if (!sale) return json(404, { error: 'Sale not found.' });
    if (sale.recordStatus === 'inactive' || !sale.salesDate || !await deps.isSaleActive(transactionNo)) {
      return json(404, { error: 'Sale is inactive or unavailable for editing.' });
    }
    if (!await deps.isProductActive(input.productCode)) return json(404, { error: 'Product is inactive or unavailable.' });
    if (input.productCode !== oldProductCode && !await deps.getPriceAsOf(input.productCode, sale.salesDate)) {
      return json(409, { code: 'NO_EFFECTIVE_PRICE', message: 'The selected Product has no active price effective on the Sales Date.' });
    }
    if (!await deps.updateDetail(transactionNo, oldProductCode, input, access.actor.role)) {
      return json(404, { error: 'Sale Detail line not found or its status has changed.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    return writeFailure(error);
  }
}

export async function handleSalesDetailStatusRequest(
  request: Request,
  transactionNoValue: unknown,
  productCodeValue: unknown,
  deps: Dependencies,
) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return json(403, { error: 'Request not allowed.' });
  }
  const access = await actorWithRight(deps, null);
  if ('response' in access) return access.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  const productCode = normalizedProductCode(productCodeValue);
  if (!transactionNo || !productCode) return json(404, { error: 'Sale Detail line not found.' });
  const body = await readBody(request);
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isDeleted !== 'boolean') {
    return json(400, { error: 'Choose a valid Sale Detail status action.' });
  }
  if (body.isDeleted && !access.actor.rights.includes('delete_sale_detail')) {
    return json(403, { error: 'You do not have permission to perform this Sale Detail action.' });
  }
  if (!body.isDeleted && access.actor.role === 'user') {
    return json(403, { error: 'Only Admins and Superadmins can restore Sale Detail lines.' });
  }
  try {
    const sale = await deps.getSale(transactionNo, access.actor.role);
    if (!sale) return json(404, { error: 'Sale not found.' });
    if (!body.isDeleted && (sale.recordStatus === 'inactive' || !sale.salesDate || !await deps.isSaleActive(transactionNo))) {
      return json(409, { error: 'Restore the Sale before restoring its Detail line.' });
    }
    if (!body.isDeleted && !await deps.isProductActive(productCode)) {
      return json(409, { error: 'Restore the Product before restoring this Detail line.' });
    }
    if (!await deps.updateDetailStatus(transactionNo, productCode, body.isDeleted)) {
      return json(404, { error: 'Sale Detail line not found or its status has changed.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    return writeFailure(error);
  }
}
