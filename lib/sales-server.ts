import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import type { SalesActor, SalesCustomerOption, SalesEditRecord, SalesEmployeeOption, SalesListRow, SalesRole, SalesStatusFilter } from '@/lib/sales';
import { customerNameSearchFilter, employeeNameSearchFilter, isEmployedOn, salesSearchFilter } from '@/lib/sales';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

function validRole(role: string): role is SalesRole {
  return role === 'user' || role === 'admin' || role === 'superadmin';
}

async function requireSalesAccess(requiredRight?: string) {
  const access = await loadCurrentErpModules();
  if (!access || access.unavailable || !validRole(access.role) ||
      !access.modules.some(({ code }) => code === 'sales') ||
      (requiredRight && !access.rights.includes(requiredRight))) {
    throw new Error('Sales access is unavailable');
  }
  return access;
}

function nullableString(value: unknown) {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid Sales record');
}

function mapSalesRow(
  value: unknown,
  role: SalesRole,
  customerNames: Map<string, string | null>,
  employeeNames: Map<string, string | null>,
  totals: Map<string, { total: string | null; unpriced: number }>,
): SalesListRow {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Sales record');
  const row = value as Record<string, unknown>;
  if (typeof row.transno !== 'string' || !totals.has(row.transno)) throw new Error('Invalid Sales record');
  const total = totals.get(row.transno)!;
  const record: SalesListRow = {
    transactionNo: row.transno,
    salesDate: nullableString(row.salesdate),
    customerNo: nullableString(row.custno),
    customerName: typeof row.custno === 'string' ? customerNames.get(row.custno) ?? null : null,
    employeeNo: nullableString(row.empno),
    employeeName: typeof row.empno === 'string' ? employeeNames.get(row.empno) ?? null : null,
    totalAmount: total.total,
    unpricedLineCount: total.unpriced,
  };
  if (role !== 'user') {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Sales record');
    record.recordStatus = row.is_deleted ? 'inactive' : 'active';
    record.stamp = nullableString(row.stamp);
  }
  return record;
}

function mapCustomer(value: unknown): SalesCustomerOption {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Customer record');
  const row = value as Record<string, unknown>;
  if (typeof row.custno !== 'string') throw new Error('Invalid Customer record');
  return { customerNo: row.custno, name: nullableString(row.custname) };
}

function mapEmployee(value: unknown): SalesEmployeeOption {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Employee record');
  const row = value as Record<string, unknown>;
  if (typeof row.empno !== 'string') throw new Error('Invalid Employee record');
  return {
    employeeNo: row.empno,
    firstName: nullableString(row.firstname),
    lastName: nullableString(row.lastname),
    ...('hiredate' in row ? { hireDate: nullableString(row.hiredate), separationDate: nullableString(row.sepdate) } : {}),
  };
}

function mapTotal(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Sales total');
  const row = value as Record<string, unknown>;
  const total = row.total_amount;
  if (typeof row.transno !== 'string' || (total !== null &&
      (typeof total !== 'string' || !/^\d+\.\d{2}$/.test(total))) ||
      typeof row.unpriced_line_count !== 'number' || !Number.isInteger(row.unpriced_line_count) || row.unpriced_line_count < 0) {
    throw new Error('Invalid Sales total');
  }
  return { transactionNo: row.transno, total, unpriced: row.unpriced_line_count };
}

const NAME_MATCH_LIMIT = 500;

function matchedCodes(rows: unknown, column: 'custno' | 'empno') {
  if (!Array.isArray(rows)) throw new Error('Invalid Sales name search result');
  return rows.map((row) => {
    const value = row && typeof row === 'object' && !Array.isArray(row) ? (row as Record<string, unknown>)[column] : undefined;
    if (typeof value !== 'string') throw new Error('Invalid Sales name search result');
    return value;
  });
}

/** Builds the Sales search clause, resolving customer and salesperson names to codes on the server. */
async function salesSearchClause(search: string, userView: boolean) {
  const client = adminClient();
  const [customers, employees] = await Promise.all([
    client.from(userView ? 'customer_active' : 'customer').select('custno')
      .or(customerNameSearchFilter(search)).limit(NAME_MATCH_LIMIT),
    client.from(userView ? 'employee_active' : 'employee').select('empno')
      .or(employeeNameSearchFilter(search)).limit(NAME_MATCH_LIMIT),
  ]);
  if (customers.error) throw customers.error;
  if (employees.error) throw employees.error;
  return salesSearchFilter(search, {
    customerNos: matchedCodes(customers.data, 'custno'),
    employeeNos: matchedCodes(employees.data, 'empno'),
  });
}

function validSalesSearch(search: string) {
  return search.length <= 100 && !/[\u0000-\u001f\u007f]/.test(search);
}

async function listOptions<T>(table: 'customer_active' | 'employee_active', columns: string, order: string[], mapper: (value: unknown) => T) {
  let query = adminClient().from(table).select(columns);
  for (const column of order) query = query.order(column, { ascending: true });
  const { data, error } = await query;
  if (error || !Array.isArray(data)) throw error ?? new Error(`Invalid ${table} result`);
  return data.map(mapper);
}

export function salesDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor(): Promise<SalesActor | null> {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Sales permissions are unavailable');
      return access;
    },
    async listSales({ status, search }: { status: SalesStatusFilter; search: string }) {
      const access = await requireSalesAccess();
      if (!['active', 'inactive', 'all'].includes(status) || search.length > 100 || /[\u0000-\u001f\u007f]/.test(search)) {
        throw new Error('Invalid Sales filters');
      }
      const role = access.role as SalesRole;
      const userView = role === 'user';
      let query = adminClient().from(userView ? 'sales_active' : 'sales')
        .select(userView ? 'transno,salesdate,custno,empno' : 'transno,salesdate,custno,empno,is_deleted,stamp');
      if (!userView && status !== 'all') query = query.eq('is_deleted', status === 'inactive');
      if (search) query = query.or(await salesSearchClause(search, userView));
      const { data, error } = await query.order('salesdate', { ascending: false }).order('transno', { ascending: false });
      if (error || !Array.isArray(data)) throw error ?? new Error('Invalid Sales list result');
      if (data.length === 0) return [];

      const salesRows = data as unknown as Record<string, unknown>[];
      const customerNos = Array.from(new Set(salesRows.map((row) => row.custno)
        .filter((value): value is string => typeof value === 'string')));
      const employeeNos = Array.from(new Set(salesRows.map((row) => row.empno)
        .filter((value): value is string => typeof value === 'string')));
      const transactionNos = salesRows.map((row) => row.transno as string);
      const [customers, employees, totalRows] = await Promise.all([
        customerNos.length ? adminClient().from(userView ? 'customer_active' : 'customer').select('custno,custname').in('custno', customerNos)
          .then(({ data: rows, error: lookupError }) => {
            if (lookupError || !Array.isArray(rows)) throw lookupError ?? new Error('Invalid Customer lookup result');
            return (rows as unknown[]).map(mapCustomer);
          }) : Promise.resolve([] as SalesCustomerOption[]),
        employeeNos.length ? adminClient().from(userView ? 'employee_active' : 'employee').select('empno,firstname,lastname').in('empno', employeeNos)
          .then(({ data: rows, error: lookupError }) => {
            if (lookupError || !Array.isArray(rows)) throw lookupError ?? new Error('Invalid Employee lookup result');
            return (rows as unknown[]).map(mapEmployee);
          }) : Promise.resolve([] as SalesEmployeeOption[]),
        adminClient().from('sales_totals').select('transno,total_amount,unpriced_line_count').in('transno', transactionNos)
          .then(({ data: rows, error: lookupError }) => {
            if (lookupError || !Array.isArray(rows)) throw lookupError ?? new Error('Sales totals are unavailable');
            return (rows as unknown[]).map(mapTotal);
          }),
      ]);
      const customerNames = new Map(customers.map(({ customerNo, name }) => [customerNo, name]));
      const employeeNames = new Map(employees.map(({ employeeNo, firstName, lastName }) => [employeeNo, [firstName, lastName].filter(Boolean).join(' ') || null]));
      const totals = new Map(totalRows.map(({ transactionNo, total, unpriced }) => [transactionNo, { total, unpriced }]));
      if (transactionNos.some((transactionNo) => !totals.has(transactionNo))) throw new Error('Missing Sales total row');
      return salesRows.map((row) => mapSalesRow(row, role, customerNames, employeeNames, totals));
    },
    async countSales({ search }: { search: string }) {
      const access = await requireSalesAccess();
      if (access.role === 'user') throw new Error('Sales status counts are manager-only');
      if (!validSalesSearch(search)) throw new Error('Invalid Sales filters');
      const clause = search ? await salesSearchClause(search, false) : null;
      const client = adminClient();
      const count = async (isDeleted: boolean) => {
        let query = client.from('sales').select('transno', { count: 'exact', head: true }).eq('is_deleted', isDeleted);
        if (clause) query = query.or(clause);
        const { count: total, error } = await query;
        if (error || typeof total !== 'number') throw error ?? new Error('Invalid Sales count result');
        return total;
      };
      const [active, inactive] = await Promise.all([count(false), count(true)]);
      return { active, inactive };
    },
    listCustomers(requiredRight = 'add_sale') {
      return requireSalesAccess(requiredRight).then(() => listOptions('customer_active', 'custno,custname', ['custname', 'custno'], mapCustomer));
    },
    listEligibleEmployees(requiredRight = 'add_sale') {
      return requireSalesAccess(requiredRight).then(() => listOptions('employee_active', 'empno,firstname,lastname,hiredate,sepdate', ['lastname', 'firstname', 'empno'], mapEmployee));
    },
    async getSaleForEdit(transactionNo: string): Promise<SalesEditRecord | null> {
      await requireSalesAccess('edit_sale');
      const { data, error } = await adminClient().from('sales').select('transno,salesdate,custno,empno')
        .eq('transno', transactionNo).eq('is_deleted', false).maybeSingle();
      if (error) throw error;
      if (data === null) return null;
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid Sale header');
      const row = data as Record<string, unknown>;
      if (row.transno !== transactionNo || typeof row.salesdate !== 'string' ||
          (row.custno !== null && typeof row.custno !== 'string') ||
          (row.empno !== null && typeof row.empno !== 'string')) {
        throw new Error('Invalid Sale header');
      }
      return {
        transactionNo: row.transno,
        salesDate: row.salesdate,
        customerNo: nullableString(row.custno),
        employeeNo: nullableString(row.empno),
      };
    },
    async getEarliestActivePayment(transactionNo: string) {
      await requireSalesAccess('edit_sale');
      // Ascending order puts NULL payment dates last, so the first row is the earliest dated active Payment.
      const { data, error } = await adminClient().from('payment').select('orno,paydate')
        .eq('transno', transactionNo).eq('is_deleted', false)
        .order('paydate', { ascending: true }).order('orno', { ascending: true }).limit(1).maybeSingle();
      if (error) throw error;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      const row = data as Record<string, unknown>;
      if (typeof row.orno !== 'string' || typeof row.paydate !== 'string') return null;
      return { receiptNo: row.orno, paymentDate: row.paydate };
    },
    async isCustomerActive(customerNo: string, requiredRight = 'add_sale') {
      await requireSalesAccess(requiredRight);
      const { data, error } = await adminClient().from('customer_active').select('custno').eq('custno', customerNo).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async isEmployeeEligible(employeeNo: string, salesDate: string, requiredRight = 'add_sale') {
      await requireSalesAccess(requiredRight);
      // employee_active excludes deleted Employees; the dates decide employment on the Sales Date.
      const { data, error } = await adminClient().from('employee_active').select('empno,hiredate,sepdate').eq('empno', employeeNo).maybeSingle();
      if (error) throw error;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
      const row = data as Record<string, unknown>;
      return isEmployedOn({ hireDate: nullableString(row.hiredate), separationDate: nullableString(row.sepdate) }, salesDate);
    },
    async createSale(input: { salesDate: string; customerNo: string; employeeNo: string }) {
      await requireSalesAccess('add_sale');
      const { data, error } = await adminClient().from('sales').insert({
        salesdate: input.salesDate,
        custno: input.customerNo,
        empno: input.employeeNo,
      }).select('transno').single();
      if (error) throw error;
      if (!data || typeof data.transno !== 'string' || !/^TR\d{6}$/.test(data.transno)) {
        throw new Error('Invalid generated Sales transaction number');
      }
      return data.transno;
    },
    async updateSaleStatus(transactionNo: string, isDeleted: boolean) {
      const access = await requireSalesAccess(isDeleted ? 'delete_sale' : undefined);
      if (!isDeleted && access.role === 'user') throw new Error('Only managers can restore Sales');
      const { data, error } = await adminClient().from('sales')
        .update({ is_deleted: isDeleted })
        .eq('transno', transactionNo)
        .eq('is_deleted', !isDeleted)
        .select('transno')
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async updateSale(transactionNo: string, input: { salesDate: string; customerNo: string; employeeNo: string }) {
      await requireSalesAccess('edit_sale');
      const { data, error } = await adminClient().rpc('update_sale_and_reprice', {
        p_transno: transactionNo,
        p_salesdate: input.salesDate,
        p_custno: input.customerNo,
        p_empno: input.employeeNo,
      });
      if (error) throw error;
      if (typeof data !== 'boolean') throw new Error('Invalid Sale edit result');
      return data;
    },
  };
}
