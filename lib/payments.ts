import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';
import { isValidSalesDate, type SalesActor, type SalesRole } from '@/lib/sales';

export type PaymentRow = {
  receiptNo: string;
  paymentDate: string | null;
  amount: string | null;
  recordStatus: 'active' | 'inactive';
  stamp: string | null;
};
export type PaymentSale = {
  transactionNo: string;
  salesDate: string | null;
  customerNo: string | null;
  customerName: string | null;
  salesTotal: string | null;
  paymentsTotal: string | null;
  balance: string | null;
  recordStatus: 'active' | 'inactive';
  stamp: string | null;
};
export type PaymentInput = { receiptNo: string; paymentDate: string; amount: string };
export type PaymentAccess = { role: Extract<SalesRole, 'admin' | 'superadmin'>; modules: ErpModule[] };

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<SalesActor | null>;
  getSale: (transactionNo: string) => Promise<PaymentSale | null>;
  listPayments: (transactionNo: string) => Promise<PaymentRow[]>;
  createPayment: (transactionNo: string, input: PaymentInput) => Promise<void>;
  updatePaymentStatus: (transactionNo: string, receiptNo: string, isDeleted: boolean) => Promise<boolean>;
};

const TRANSACTION_NO = /^TR\d{6}$/;
const RECEIPT_NO = /^OR\d{6}$/;
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizePaymentAmount(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length > 11 || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [rawWhole, fraction = ''] = value.trim().split('.');
  const whole = rawWhole.replace(/^0+(?=\d)/, '');
  if (whole.length > 8 || (whole === '0' && Number(fraction) === 0)) return null;
  return `${whole}.${fraction.padEnd(2, '0')}`;
}

export const PAYMENT_BEFORE_SALE_MESSAGE = 'Payment date cannot be before the Sales Date.';

/** A payment (official receipt) cannot predate the Sale it pays for. */
export function isPaymentBeforeSale(paymentDate: string | null, salesDate: string | null) {
  return Boolean(paymentDate && salesDate && paymentDate < salesDate);
}

/**
 * Overpayment is allowed: the prototype has no payment rule and the guide only asks to show
 * balance = total - payments (Sec. 4.2), so a negative balance is kept and flagged as Overpaid.
 */
export function isOverpaid(balance: string | null) {
  if (balance === null) return false;
  const amount = Number(balance);
  return Number.isFinite(amount) && amount < 0;
}

function normalizedTransactionNo(value: unknown) {
  return typeof value === 'string' && TRANSACTION_NO.test(value.trim().toUpperCase())
    ? value.trim().toUpperCase() : null;
}

function normalizedReceiptNo(value: unknown) {
  return typeof value === 'string' && RECEIPT_NO.test(value.trim().toUpperCase())
    ? value.trim().toUpperCase() : null;
}

/**
 * Design decision (S4-DEV-03 / S4-DEV-06): the guide's rights catalogue has exactly 36 rights and none
 * covers Payments or balances. Rather than inventing a 37th right, Payments and balances are restricted
 * to Admin/Superadmin accounts, enforced on the server and explained in the UI with this text.
 */
export const PAYMENTS_MANAGER_ONLY_NOTE =
  'Payments and balances are managed by Admin and Superadmin accounts only. The rights catalogue (36 rights) has no Payment right, so this access cannot be granted to User accounts.';

function authorizedRole(actor: SalesActor | null): actor is SalesActor & { role: 'admin' | 'superadmin' } {
  // The guide has no Payment-specific right, so the approved fallback is manager-only access.
  return Boolean(actor && !actor.unavailable &&
    (actor.role === 'admin' || actor.role === 'superadmin') &&
    actor.modules.some(({ code }) => code === 'sales'));
}

function access(actor: SalesActor & { role: 'admin' | 'superadmin' }): PaymentAccess {
  return { role: actor.role, modules: actor.modules };
}

function parsePayment(value: unknown): PaymentInput | null {
  if (!isRecord(value) || Object.keys(value).length !== 3 ||
      !Object.hasOwn(value, 'receiptNo') || !Object.hasOwn(value, 'paymentDate') || !Object.hasOwn(value, 'amount')) return null;
  const receiptNo = typeof value.receiptNo === 'string' ? value.receiptNo.trim().toUpperCase() : '';
  const amount = normalizePaymentAmount(value.amount);
  if (!RECEIPT_NO.test(receiptNo) || !isValidSalesDate(value.paymentDate) || !amount) return null;
  return { receiptNo, paymentDate: value.paymentDate, amount };
}

async function readBody(request: Request) {
  try { return await request.json(); }
  catch { return null; }
}

async function managerAccess(deps: Dependencies) {
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Payments are temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (actor.unavailable) return { response: json(503, { error: 'Payments are temporarily unavailable.' }) };
  if (!authorizedRole(actor)) return { response: json(403, { error: 'Payments are available only to Admins and Superadmins with Sales access.' }) };
  return { access: access(actor) };
}

export type PaymentsPageResult =
  | { kind: 'ok'; access: PaymentAccess; sale: PaymentSale; payments: PaymentRow[] }
  | { kind: 'unauthenticated' | 'forbidden' | 'not_found' | 'unavailable' };

export async function loadPaymentsPage(transactionNoValue: unknown, deps: Dependencies): Promise<PaymentsPageResult> {
  let actor: SalesActor | null;
  try { actor = await deps.getActor(); }
  catch { return { kind: 'unavailable' }; }
  if (!actor) return { kind: 'unauthenticated' };
  if (actor.unavailable) return { kind: 'unavailable' };
  if (!authorizedRole(actor)) return { kind: 'forbidden' };
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  if (!transactionNo) return { kind: 'not_found' };
  try {
    const sale = await deps.getSale(transactionNo);
    if (!sale) return { kind: 'not_found' };
    const payments = await deps.listPayments(transactionNo);
    return { kind: 'ok', access: access(actor), sale, payments };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function handleListPaymentsRequest(transactionNoValue: unknown, deps: Dependencies) {
  const auth = await managerAccess(deps);
  if ('response' in auth) return auth.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  if (!transactionNo) return json(404, { error: 'Sale not found.' });
  try {
    const sale = await deps.getSale(transactionNo);
    if (!sale) return json(404, { error: 'Sale not found.' });
    return json(200, { sale, payments: await deps.listPayments(transactionNo) });
  } catch {
    return json(503, { error: 'Payments are temporarily unavailable.' });
  }
}

export async function handleCreatePaymentRequest(request: Request, transactionNoValue: unknown, deps: Dependencies) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return json(403, { error: 'Request not allowed.' });
  }
  const auth = await managerAccess(deps);
  if ('response' in auth) return auth.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  if (!transactionNo) return json(404, { error: 'Sale not found.' });
  const input = parsePayment(await readBody(request));
  if (!input) return json(400, { error: 'Enter an OR number, a valid Payment Date, and a positive Amount.' });
  try {
    const sale = await deps.getSale(transactionNo);
    if (!sale || sale.recordStatus === 'inactive') return json(404, { error: 'Choose an active Sale.' });
    if (!sale.salesTotal || !sale.balance) return json(409, { error: 'Payment cannot be recorded while the Sale total or balance is unavailable.' });
    if (isPaymentBeforeSale(input.paymentDate, sale.salesDate)) return json(400, { error: PAYMENT_BEFORE_SALE_MESSAGE });
    await deps.createPayment(transactionNo, input);
    return json(201, { saved: true });
  } catch (error) {
    if (isRecord(error) && error.code === '23505') return json(409, { error: 'That official receipt number is already in use.' });
    if (isRecord(error) && (error.code === '23503' || error.code === '23514')) return json(409, { error: 'The Sale is no longer available for payment.' });
    return json(503, { error: 'Payment could not be saved. Try again or contact an administrator.' });
  }
}

export async function handlePaymentStatusRequest(
  request: Request,
  transactionNoValue: unknown,
  receiptNoValue: unknown,
  deps: Dependencies,
) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return json(403, { error: 'Request not allowed.' });
  }
  const auth = await managerAccess(deps);
  if ('response' in auth) return auth.response;
  const transactionNo = normalizedTransactionNo(transactionNoValue);
  const receiptNo = normalizedReceiptNo(receiptNoValue);
  if (!transactionNo || !receiptNo) return json(404, { error: 'Payment not found.' });
  const body = await readBody(request);
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isDeleted !== 'boolean') {
    return json(400, { error: 'Choose a valid Payment status action.' });
  }

  try {
    const sale = await deps.getSale(transactionNo);
    if (!sale) return json(404, { error: 'Sale not found.' });
    if (!body.isDeleted && sale.recordStatus === 'inactive') {
      return json(409, { error: 'Restore the Sale before restoring this Payment.' });
    }
    if (!body.isDeleted) {
      // The Sales Date may have moved since the Payment was deleted: a restore must still respect it.
      const payment = (await deps.listPayments(transactionNo)).find((row) => row.receiptNo === receiptNo);
      if (payment && isPaymentBeforeSale(payment.paymentDate, sale.salesDate)) {
        return json(409, { error: PAYMENT_BEFORE_SALE_MESSAGE });
      }
    }
    if (!await deps.updatePaymentStatus(transactionNo, receiptNo, body.isDeleted)) {
      return json(404, { error: 'Payment not found or its status has changed. Refresh the list.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    if (isRecord(error) && error.code === '23514' && error.message === 'active_parent_required') {
      return json(409, { error: 'Restore the Sale before restoring this Payment.' });
    }
    if (isRecord(error) && error.code === '23503') {
      return json(409, { error: 'The Sale or Payment is no longer available.' });
    }
    return json(503, { error: 'Payment status could not be changed. Try again or contact an administrator.' });
  }
}
