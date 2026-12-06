import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { jobHistoryDependencies } from '@/lib/job-history-server';
import type { JobHistoryRole } from '@/lib/job-history';
import { normalizeUnitPrice } from '@/lib/price-history';
import { todayInManila } from '@/lib/price-history-server';
import type { ReportCode, ReportEmployeeOption, ReportRow } from '@/lib/reports';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

const reportRight: Record<ReportCode, string> = {
  'product-master-list': 'product_master_list',
  'active-employees': 'active_employees',
  'all-employees': 'all_employees',
  'employee-job-history': 'employee_job_history',
  'top-customers': 'top_customers',
  'top-products': 'top_products',
  'top-sales': 'top_sales',
};

async function requireReportAccess(report: ReportCode) {
  const access = await loadCurrentErpModules();
  if (!access || access.unavailable || !['user', 'admin', 'superadmin'].includes(access.role) ||
      !access.modules.some(({ code }) => code === 'reports') || !access.rights.includes(reportRight[report])) {
    throw new Error('Report access is unavailable');
  }
  if (report === 'employee-job-history' &&
      (!access.modules.some(({ code }) => code === 'human_resources') || !access.rights.includes('view_job_history'))) {
    throw new Error('Job History report access is unavailable');
  }
  return access;
}

function record(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid report row');
  return value as Record<string, unknown>;
}

function nullable(value: unknown) {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid report field');
}

function mapEmployee(value: unknown, manager: boolean): ReportRow {
  const row = record(value);
  if (typeof row.empno !== 'string') throw new Error('Invalid Employee report row');
  const result: ReportRow = {
    employeeNo: row.empno,
    firstName: nullable(row.firstname),
    lastName: nullable(row.lastname),
    gender: nullable(row.gender),
    hireDate: nullable(row.hiredate),
    separationDate: nullable(row.sepdate),
  };
  if (manager) {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Employee report row');
    result.recordStatus = row.is_deleted ? 'Inactive' : 'Active';
    result.stamp = nullable(row.stamp);
  }
  return result;
}

function mapHistoryEmployee(value: unknown): ReportEmployeeOption {
  const row = record(value);
  if (typeof row.empno !== 'string') throw new Error('Invalid Employee option');
  const name = [row.firstname, row.lastname].filter((part) => typeof part === 'string' && part.trim()).join(' ');
  return { employeeNo: row.empno, name: name || row.empno };
}

export function reportDependencies() {
  return {
    getActor: loadCurrentErpModules,
    async listProducts(): Promise<ReportRow[]> {
      await requireReportAccess('product-master-list');
      const { data, error } = await adminClient().from('product_active')
        .select('prodcode,description,unit').order('prodcode', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Product report is unavailable');
      const products = data.map((value: unknown) => {
        const row = record(value);
        if (typeof row.prodcode !== 'string') throw new Error('Invalid Product report row');
        return { productCode: row.prodcode, description: nullable(row.description), unit: nullable(row.unit) };
      });
      if (!products.length) return [];
      const { data: priceRows, error: priceError } = await adminClient().rpc('product_prices_as_of', {
        p_prod_codes: products.map(({ productCode }) => productCode),
        p_as_of: todayInManila(),
      });
      if (priceError || !Array.isArray(priceRows)) throw priceError ?? new Error('Current Product prices are unavailable');
      const requested = new Set(products.map(({ productCode }) => productCode));
      const prices = new Map<string, string | null>();
      for (const value of priceRows as unknown[]) {
        const row = record(value);
        if (typeof row.prodcode !== 'string' || !requested.has(row.prodcode) || prices.has(row.prodcode)) {
          throw new Error('Invalid Product price result');
        }
        if (row.unitprice === null) {
          prices.set(row.prodcode, null);
          continue;
        }
        const price = normalizeUnitPrice(typeof row.unitprice === 'number' ? String(row.unitprice) : row.unitprice);
        if (!price) throw new Error('Invalid Product price result');
        prices.set(row.prodcode, price);
      }
      return products.map((product) => ({ ...product, currentPrice: prices.get(product.productCode) ?? null }));
    },
    async listEmployees(report: 'active-employees' | 'all-employees'): Promise<ReportRow[]> {
      const access = await requireReportAccess(report);
      const activeOnly = report === 'active-employees';
      const manager = access.role !== 'user';
      if (!manager) {
        let query = adminClient().from('employee_active').select('empno,firstname,lastname,gender,hiredate,sepdate');
        if (activeOnly) query = query.is('sepdate', null);
        const { data, error } = await query.order('empno', { ascending: true });
        if (error || !Array.isArray(data)) throw error ?? new Error('Employee report is unavailable');
        return data.map((value: unknown) => mapEmployee(value, false));
      }
      let query = adminClient().from('employee').select('empno,firstname,lastname,gender,hiredate,sepdate,is_deleted,stamp');
      if (activeOnly) query = query.is('sepdate', null);
      const { data, error } = await query.order('empno', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Employee report is unavailable');
      return data.map((value: unknown) => mapEmployee(value, true));
    },
    async listHistoryEmployees(): Promise<ReportEmployeeOption[]> {
      const access = await requireReportAccess('employee-job-history');
      if (access.role === 'user') {
        const { data, error } = await adminClient().from('employee_active')
          .select('empno,firstname,lastname').order('empno', { ascending: true });
        if (error || !Array.isArray(data)) throw error ?? new Error('Employee options are unavailable');
        return data.map(mapHistoryEmployee);
      }
      const { data, error } = await adminClient().from('employee')
        .select('empno,firstname,lastname').order('empno', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Employee options are unavailable');
      return data.map(mapHistoryEmployee);
    },
    async getEmployeeHistory(employeeNo: string) {
      const access = await requireReportAccess('employee-job-history');
      const history = jobHistoryDependencies();
      const [employee, records] = await Promise.all([
        history.getEmployee(employeeNo, access.role as JobHistoryRole),
        history.listHistory(employeeNo),
      ]);
      if (!employee) return null;
      return {
        employeeNo,
        employeeName: [employee.firstName, employee.lastName].filter(Boolean).join(' ') || employeeNo,
        records: records.map(({ effectiveDate, jobCode, jobDescription, departmentCode, departmentName, salary, recordStatus, stamp }) => ({
          effectiveDate, jobCode, jobDescription, departmentCode, departmentName, salary, recordStatus, stamp,
        })),
      };
    },
    async listTopCustomers(filters: { from: string; to: string; topN: number }): Promise<ReportRow[]> {
      await requireReportAccess('top-customers');
      // DBA-03 RPC contract: date range/top N in, fully priced active Sales ranked, decimal totals returned as text.
      const { data, error } = await adminClient().rpc('report_top_customers', {
        p_from: filters.from, p_to: filters.to, p_top_n: filters.topN,
      });
      if (error || !Array.isArray(data)) throw error ?? new Error('Top Customers report is unavailable');
      return data.map((value: unknown) => {
        const row = record(value);
        if (typeof row.custno !== 'string' || (row.custname !== null && typeof row.custname !== 'string') ||
            typeof row.sales_total !== 'string' || !/^\d+\.\d{2}$/.test(row.sales_total)) throw new Error('Invalid Top Customers row');
        return { customerNo: row.custno, customerName: nullable(row.custname), salesTotal: row.sales_total };
      });
    },
    async listTopProducts(filters: { from: string; to: string; topN: number }): Promise<ReportRow[]> {
      await requireReportAccess('top-products');
      // DBA-03 RPC contract: rank complete active Sales only; return exact decimal quantity and money text.
      const { data, error } = await adminClient().rpc('report_top_products', {
        p_from: filters.from, p_to: filters.to, p_top_n: filters.topN,
      });
      if (error || !Array.isArray(data)) throw error ?? new Error('Top Products report is unavailable');
      return data.map((value: unknown) => {
        const row = record(value);
        if (typeof row.prodcode !== 'string' || (row.description !== null && typeof row.description !== 'string') ||
            typeof row.total_quantity !== 'string' || !/^\d+\.\d{2}$/.test(row.total_quantity) ||
            typeof row.sales_total !== 'string' || !/^\d+\.\d{2}$/.test(row.sales_total)) throw new Error('Invalid Top Products row');
        return { productCode: row.prodcode, description: nullable(row.description), totalQuantity: row.total_quantity, salesTotal: row.sales_total };
      });
    },
    async listTopSales(filters: { from: string; to: string; topN: number }): Promise<ReportRow[]> {
      await requireReportAccess('top-sales');
      // DBA-03 RPC contract: return complete active Sales within the date range, ranked by exact text totals.
      const { data, error } = await adminClient().rpc('report_top_sales', {
        p_from: filters.from, p_to: filters.to, p_top_n: filters.topN,
      });
      if (error || !Array.isArray(data)) throw error ?? new Error('Top Sales report is unavailable');
      return data.map((value: unknown) => {
        const row = record(value);
        if (typeof row.transno !== 'string' || typeof row.salesdate !== 'string' ||
            (row.custno !== null && typeof row.custno !== 'string') ||
            (row.custname !== null && typeof row.custname !== 'string') ||
            (row.employee_name !== null && typeof row.employee_name !== 'string') ||
            typeof row.sales_total !== 'string' || !/^\d+\.\d{2}$/.test(row.sales_total)) throw new Error('Invalid Top Sales row');
        return {
          transactionNo: row.transno, salesDate: row.salesdate,
          customerNo: nullable(row.custno), customerName: nullable(row.custname),
          employeeName: nullable(row.employee_name), salesTotal: row.sales_total,
        };
      });
    },
  };
}
