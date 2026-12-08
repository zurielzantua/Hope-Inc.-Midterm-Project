import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { normalizeUnitPrice } from '@/lib/price-history';
import type { SalesListRow, SalesRole } from '@/lib/sales';
import type { SaleProductOption, SalesDetailInput, SalesDetailRow } from '@/lib/sales-details';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

async function requireSalesAccess(right?: string) {
  const access = await loadCurrentErpModules();
  if (!access || access.unavailable || !['user', 'admin', 'superadmin'].includes(access.role) ||
      !access.modules.some(({ code }) => code === 'sales') || (right && !access.rights.includes(right))) {
    throw new Error('Sales Detail access is unavailable');
  }
  return access;
}

function text(value: unknown) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  throw new Error('Invalid Sales Detail record');
}

function nullableText(value: unknown) {
  return value === null ? null : text(value);
}

function record(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid database row');
  return value as Record<string, unknown>;
}

function records(value: unknown) {
  if (!Array.isArray(value)) throw new Error('Invalid database rows');
  return value.map(record);
}

function assertRole(accessRole: string, role: SalesRole) {
  if (accessRole !== role) throw new Error('Sales role changed during the request');
}

function mapProduct(value: unknown): { productCode: string; description: string | null; unit: string | null } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Product record');
  const row = value as Record<string, unknown>;
  if (typeof row.prodcode !== 'string') throw new Error('Invalid Product record');
  return { productCode: row.prodcode, description: nullableText(row.description), unit: nullableText(row.unit) };
}

function mapSaleTotal(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Sales total');
  const row = value as Record<string, unknown>;
  const totalAmount = row.total_amount;
  if ((totalAmount !== null && (typeof totalAmount !== 'string' || !/^\d+\.\d{2}$/.test(totalAmount))) ||
      typeof row.unpriced_line_count !== 'number' || !Number.isInteger(row.unpriced_line_count) || row.unpriced_line_count < 0) {
    throw new Error('Invalid Sales total');
  }
  return { totalAmount, unpricedLineCount: row.unpriced_line_count };
}

async function priceAsOf(productCodes: string[], salesDate: string) {
  if (!productCodes.length) return new Map<string, string>();
  const { data, error } = await adminClient().rpc('product_prices_as_of', {
    p_prod_codes: productCodes,
    p_as_of: salesDate,
  });
  if (error || !Array.isArray(data)) throw error ?? new Error('Product prices are unavailable');
  const prices = new Map<string, string>();
  for (const value of records(data)) {
    const row = record(value);
    if (typeof row.prodcode !== 'string') throw new Error('Invalid Product price result');
    const unitPrice = normalizeUnitPrice(text(row.unitprice));
    if (!unitPrice) throw new Error('Invalid Product price result');
    prices.set(row.prodcode, unitPrice);
  }
  return prices;
}

export function salesDetailDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor() {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Sales permissions are unavailable');
      return access;
    },
    async getSale(transactionNo: string, role: SalesRole): Promise<SalesListRow | null> {
      const access = await requireSalesAccess();
      assertRole(access.role, role);
      const userView = role === 'user';
      const { data: row, error } = await adminClient().from(userView ? 'sales_active' : 'sales')
        .select(userView ? 'transno,salesdate,custno,empno' : 'transno,salesdate,custno,empno,is_deleted,stamp')
        .eq('transno', transactionNo)
        .maybeSingle();
      if (error) throw error;
      if (!row) return null;
      const saleRow = record(row);
      const { data: totalRow, error: totalError } = await adminClient().from('sales_totals')
        .select('transno,total_amount,unpriced_line_count').eq('transno', transactionNo).maybeSingle();
      if (totalError || !totalRow) throw totalError ?? new Error('Sales total is unavailable');
      const total = mapSaleTotal(totalRow);
      const customerNo = nullableText(saleRow.custno);
      const employeeNo = nullableText(saleRow.empno);
      // Header subtitle (prototype "date · customer"): names come from role-appropriate tables only.
      const [customerResult, employeeResult] = await Promise.all([
        customerNo ? adminClient().from(userView ? 'customer_active' : 'customer').select('custname').eq('custno', customerNo).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        employeeNo ? adminClient().from(userView ? 'employee_active' : 'employee').select('firstname,lastname').eq('empno', employeeNo).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (customerResult.error) throw customerResult.error;
      if (employeeResult.error) throw employeeResult.error;
      const customerRow = customerResult.data ? record(customerResult.data) : null;
      const employeeRow = employeeResult.data ? record(employeeResult.data) : null;
      const employeeName = employeeRow
        ? [nullableText(employeeRow.firstname), nullableText(employeeRow.lastname)].filter(Boolean).join(' ') || null
        : null;
      const sale: SalesListRow = {
        transactionNo: text(saleRow.transno),
        salesDate: nullableText(saleRow.salesdate),
        customerNo,
        customerName: customerRow ? nullableText(customerRow.custname) : null,
        employeeNo,
        employeeName,
        totalAmount: total.totalAmount,
        unpricedLineCount: total.unpricedLineCount,
      };
      if (!userView) {
        if (typeof saleRow.is_deleted !== 'boolean') throw new Error('Invalid Sales record');
        sale.recordStatus = saleRow.is_deleted ? 'inactive' : 'active';
        sale.stamp = nullableText(saleRow.stamp);
      }
      return sale;
    },
    async listDetails(transactionNo: string, role: SalesRole): Promise<SalesDetailRow[]> {
      const access = await requireSalesAccess('view_sale_detail');
      assertRole(access.role, role);
      const userView = role === 'user';
      const { data, error } = await adminClient().from(userView ? 'salesdetail_active' : 'salesdetail')
        .select(userView ? 'transno,prodcode,quantity' : 'transno,prodcode,quantity,is_deleted,stamp')
        .eq('transno', transactionNo);
      if (error) throw error;
      const detailRows = records(data);
      if (!detailRows.length) return [];

      const codes = Array.from(new Set(detailRows.map((row) => text(row.prodcode))));
      const [productsResult, linePricesResult] = await Promise.all([
        adminClient().from(userView ? 'product_active' : 'product').select('prodcode,description,unit').in('prodcode', codes),
        adminClient().from('v_saleline').select('prodcode,unitprice,linetotal').eq('transno', transactionNo),
      ]);
      if (productsResult.error) throw productsResult.error;
      if (linePricesResult.error) throw linePricesResult.error;
      const products = new Map(records(productsResult.data).map((value) => {
        const product = mapProduct(value);
        return [product.productCode, product] as const;
      }));
      const prices = new Map(records(linePricesResult.data).map((row) => [
        text(row.prodcode), { unitPrice: nullableText(row.unitprice), lineTotal: nullableText(row.linetotal) },
      ]));
      return detailRows.map((row) => {
        const code = text(row.prodcode);
        const product = products.get(code);
        const line = prices.get(code);
        if (!product) throw new Error('Sale Detail Product is unavailable');
        const detail: SalesDetailRow = {
          productCode: code,
          description: product.description,
          quantity: text(row.quantity),
          unitPrice: line?.unitPrice ?? null,
          lineTotal: line?.lineTotal ?? null,
        };
        if (!userView) {
          if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Sale Detail record');
          detail.recordStatus = row.is_deleted ? 'inactive' : 'active';
          detail.stamp = nullableText(row.stamp);
        }
        return detail;
      });
    },
    async listProductsAsOf(salesDate: string): Promise<SaleProductOption[]> {
      await requireSalesAccess();
      const { data, error } = await adminClient().from('product_active')
        .select('prodcode,description,unit').order('description', { ascending: true }).order('prodcode', { ascending: true });
      if (error) throw error;
      const products = records(data).map(mapProduct);
      const prices = await priceAsOf(products.map(({ productCode }) => productCode), salesDate);
      return products.flatMap((product) => {
        const unitPrice = prices.get(product.productCode);
        return unitPrice ? [{ ...product, unitPrice }] : [];
      });
    },
    async getDetailForEdit(transactionNo: string, productCode: string, role: SalesRole) {
      return (await this.listDetails(transactionNo, role)).find((row) =>
        row.productCode === productCode && row.recordStatus !== 'inactive') ?? null;
    },
    async isSaleActive(transactionNo: string) {
      await requireSalesAccess();
      const { data, error } = await adminClient().from('sales_active').select('transno').eq('transno', transactionNo).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async isProductActive(productCode: string) {
      await requireSalesAccess();
      const { data, error } = await adminClient().from('product_active').select('prodcode').eq('prodcode', productCode).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async getPriceAsOf(productCode: string, salesDate: string) {
      await requireSalesAccess();
      const { data, error } = await adminClient().rpc('product_price_as_of', {
        p_prod_code: productCode,
        p_as_of: salesDate,
      });
      if (error) throw error;
      if (data === null) return null;
      return normalizeUnitPrice(text(data));
    },
    async createDetail(transactionNo: string, input: SalesDetailInput) {
      await requireSalesAccess('add_sale_detail');
      const { error } = await adminClient().from('salesdetail').insert({
        transno: transactionNo,
        prodcode: input.productCode,
        quantity: input.quantity,
      });
      if (error) throw error;
    },
    async updateDetail(transactionNo: string, oldProductCode: string, input: SalesDetailInput) {
      await requireSalesAccess('edit_sale_detail');
      const { data, error } = await adminClient().from('salesdetail')
        .update({ prodcode: input.productCode, quantity: input.quantity })
        .eq('transno', transactionNo).eq('prodcode', oldProductCode).eq('is_deleted', false)
        .select('transno').maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async updateDetailStatus(transactionNo: string, productCode: string, isDeleted: boolean) {
      const access = await requireSalesAccess(isDeleted ? 'delete_sale_detail' : undefined);
      if (!isDeleted && access.role === 'user') throw new Error('Only managers can restore Sale Detail lines');
      const { data, error } = await adminClient().from('salesdetail')
        .update({ is_deleted: isDeleted })
        .eq('transno', transactionNo).eq('prodcode', productCode).eq('is_deleted', !isDeleted)
        .select('transno').maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  };
}
