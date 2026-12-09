'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isEmployedOn, type SalesCustomerOption, type SalesEditRecord, type SalesEmployeeOption } from '@/lib/sales';

/** Shown in the read-only Transaction No. field of a new Sale: the database allocates the number on save. */
export const NEW_SALE_TRANSACTION_NO = 'Auto-assigned on save (TR######)';

export function SaleHeaderForm({ customers, employees, sale, defaultSalesDate = '', salesDateLimit = null }: {
  customers: SalesCustomerOption[];
  employees: SalesEmployeeOption[];
  sale?: SalesEditRecord;
  defaultSalesDate?: string;
  /** Edit only: the Sales Date may not move past the earliest active Payment. */
  salesDateLimit?: { maxDate: string; message: string } | null;
}) {
  const isEditing = Boolean(sale);
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [salesDate, setSalesDate] = useState(sale?.salesDate ?? defaultSalesDate);
  const [employeeNo, setEmployeeNo] = useState(sale?.employeeNo ?? '');
  // Offer only Employees employed on the selected Sales Date; the server applies the same rule.
  const employedOnDate = employees.filter((employee) => isEmployedOn(employee, salesDate));
  // An edited Sale keeps its current salesperson while its date is unchanged.
  const keepsCurrentAssignment = Boolean(sale?.employeeNo) && salesDate === sale?.salesDate;
  const selectedIsOffered = employedOnDate.some((employee) => employee.employeeNo === employeeNo) ||
    (keepsCurrentAssignment && employeeNo === sale?.employeeNo);
  const hasCustomerChoices = customers.length > 0 || Boolean(sale);
  const hasEmployeeChoices = employedOnDate.length > 0 || keepsCurrentAssignment;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const submittedDate = String(form.get('salesDate') ?? '');
    if (salesDateLimit && submittedDate !== sale?.salesDate && submittedDate > salesDateLimit.maxDate) {
      setError(salesDateLimit.message);
      setSaving(false);
      return;
    }
    const body = {
      salesDate: String(form.get('salesDate') ?? ''),
      customerNo: String(form.get('customerNo') ?? ''),
      employeeNo: String(form.get('employeeNo') ?? ''),
    };
    try {
      const response = await fetch(sale ? `/api/sales/${encodeURIComponent(sale.transactionNo)}` : '/api/sales', {
        method: sale ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; transactionNo?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : 'Sale header could not be saved. Try again.');
        return;
      }
      const transactionNo = typeof result?.transactionNo === 'string' ? result.transactionNo : '';
      router.replace(`/erp/modules/sales?q=${encodeURIComponent(transactionNo || sale?.transactionNo || '')}&notice=${isEditing ? 'updated' : 'created'}`);
    } catch {
      setError('Sale header could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">Sales / {isEditing ? 'Edit Sale' : 'New Sale'}</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">{isEditing ? 'Edit Sale' : 'New Sale'}</h1>
        {sale ? (
          <>
            <p className="mt-2 text-sm text-muted">Transaction No. <span className="font-semibold text-ink">{sale.transactionNo}</span> cannot be edited.</p>
            <p className="mt-1 text-sm text-muted">Changing the Sales Date reprices every Sale Detail from Price History. The update is rejected without saving if any line has no eligible price.</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">Transaction No. is assigned automatically and cannot be edited.</p>
        )}
      </header>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sales-transaction-no" className="mb-1 block text-sm font-medium text-ink">Transaction No.</label>
          {/* Display only: no name attribute, so it is never submitted; the server allocates/keeps the key. */}
          <input id="sales-transaction-no" type="text" readOnly aria-readonly="true"
            value={sale?.transactionNo ?? NEW_SALE_TRANSACTION_NO}
            aria-describedby="sales-transaction-no-hint" className="form-input cursor-not-allowed bg-cloud text-muted" />
          <p id="sales-transaction-no-hint" className="mt-1 text-xs text-muted">Auto-numbered; cannot be edited.</p>
        </div>
        <div>
          <label htmlFor="sales-date" className="mb-1 block text-sm font-medium text-ink">Sales Date *</label>
          <input id="sales-date" name="salesDate" type="date" required value={salesDate} max={salesDateLimit && (!sale || sale.salesDate <= salesDateLimit.maxDate) ? salesDateLimit.maxDate : undefined}
            aria-describedby={salesDateLimit ? 'sales-date-limit-hint' : undefined}
            onChange={(event) => setSalesDate(event.target.value)} className="form-input" />
          {salesDateLimit && <p id="sales-date-limit-hint" className="mt-1 text-xs text-muted">On or before {salesDateLimit.maxDate}, the earliest active Payment date.</p>}
        </div>
        <div>
          <label htmlFor="sales-customer" className="mb-1 block text-sm font-medium text-ink">Customer *</label>
          <select id="sales-customer" name="customerNo" required defaultValue={sale?.customerNo ?? ''} className="form-input">
            <option value="" disabled>Select a Customer</option>
            {sale?.customerNo && !customers.some(({ customerNo }) => customerNo === sale.customerNo) &&
              <option value={sale.customerNo}>{sale.customerNo} · Current Assignment</option>}
            {customers.map((customer) => <option key={customer.customerNo} value={customer.customerNo}>
              {customer.customerNo}{customer.name ? ` · ${customer.name}` : ''}
            </option>)}
          </select>
          {customers.length === 0 && <p className="mt-1 text-xs text-muted">No active Customers are available.</p>}
        </div>
        <div>
          <label htmlFor="sales-employee" className="mb-1 block text-sm font-medium text-ink">Employee (Salesperson) *</label>
          <select id="sales-employee" name="employeeNo" required value={selectedIsOffered ? employeeNo : ''}
            onChange={(event) => setEmployeeNo(event.target.value)} aria-describedby="sales-employee-hint" className="form-input">
            <option value="" disabled>Select an eligible Employee</option>
            {keepsCurrentAssignment && sale?.employeeNo && !employedOnDate.some(({ employeeNo: code }) => code === sale.employeeNo) &&
              <option value={sale.employeeNo}>{sale.employeeNo} · Current Assignment</option>}
            {employedOnDate.map((employee) => <option key={employee.employeeNo} value={employee.employeeNo}>
              {employee.employeeNo}{[employee.firstName, employee.lastName].filter(Boolean).join(' ') ? ` · ${[employee.firstName, employee.lastName].filter(Boolean).join(' ')}` : ''}
            </option>)}
          </select>
          <p id="sales-employee-hint" className="mt-1 text-xs text-muted">
            {employedOnDate.length === 0 ? 'No active Employees were employed on this Sales Date.' : 'Only Employees employed on the Sales Date are listed.'}
          </p>
        </div>
      </div>

      {error && <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">{error}</p>}

      <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <Link href="/erp/modules/sales" className="button-secondary">Cancel</Link>
        <button type="submit" disabled={saving || !hasCustomerChoices || !hasEmployeeChoices}
          className="button-primary disabled:cursor-not-allowed disabled:opacity-60">
          {saving ? 'Saving…' : isEditing ? 'Update Sale' : 'Save Sale'}
        </button>
      </div>
    </form>
  );
}
