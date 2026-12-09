'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { isEmployedOn, type SalesCustomerOption, type SalesEditRecord, type SalesEmployeeOption } from '@/lib/sales';
import { Button, LinkButton } from '@/app/ui/button';
import { FormField } from '@/app/ui/form-field';
import { Notice } from '@/app/ui/notice';
import { PageHeader } from '@/app/ui/page-header';

/** Shown in the read-only Transaction No. field of a new Sale: the database allocates the number on save. */
export const NEW_SALE_TRANSACTION_NO = 'Auto-assigned on save (TR######)';

const LIST_PATH = '/erp/modules/sales';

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
  const errorRef = useRef<HTMLDivElement>(null);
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

  // Failed submit: move focus to the error so keyboard and screen-reader users find it.
  useEffect(() => {
    if (error) errorRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [error]);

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

  const title = isEditing ? 'Edit Sale' : 'New Sale';
  return (
    <>
      <PageHeader
        title={title}
        description={isEditing
          ? 'Update the sale header. Line items are managed on the Sale Details page.'
          : 'Create the sale header, then add its line items on the Sale Details page.'}
        breadcrumbs={[{ label: 'Sales', href: LIST_PATH }, { label: sale ? `Edit ${sale.transactionNo}` : 'New Sale' }]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={submit} aria-labelledby="sale-header-heading" aria-busy={saving || undefined}
          className="rounded-panel border border-line bg-surface p-4 shadow-panel sm:p-6">
          <h2 id="sale-header-heading" className="text-section text-ink">Sale header</h2>
          <p className="mt-1 text-meta text-muted">Fields marked <span aria-hidden="true" className="text-danger">*</span><span className="sr-only">with an asterisk</span> are required.</p>

          {sale && (
            <Notice tone="info" className="mt-4">
              Changing the Sales Date reprices every Sale Detail from Price History. The update is rejected without saving if any line has no eligible price.
            </Notice>
          )}

          <div ref={errorRef}>
            {error && <Notice tone="error" title="The sale was not saved" focusable className="mt-4">{error}</Notice>}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sales-transaction-no" className="field-label">Transaction No.</label>
              {/* Display only: no name attribute, so it is never submitted; the server allocates/keeps the key. */}
              <input id="sales-transaction-no" type="text" readOnly aria-readonly="true"
                value={sale?.transactionNo ?? NEW_SALE_TRANSACTION_NO}
                aria-describedby="sales-transaction-no-hint" className={`form-input cursor-not-allowed bg-subtle ${sale ? 'font-semibold tabular-nums text-ink' : 'text-muted'}`} />
              <p id="sales-transaction-no-hint" className="mt-1 text-meta text-muted">Auto-numbered; cannot be edited.</p>
            </div>
            <FormField id="sales-date" label="Sales Date" required
              hint={salesDateLimit ? 'On or before ' + salesDateLimit.maxDate + ', the earliest active Payment date.' : isEditing ? undefined : 'Defaults to today.'}>
              {(field) => (
                <input {...field} name="salesDate" type="date" value={salesDate} disabled={saving}
                  max={salesDateLimit && (!sale || sale.salesDate <= salesDateLimit.maxDate) ? salesDateLimit.maxDate : undefined}
                  onChange={(event) => setSalesDate(event.target.value)} className="form-input tabular-nums" />
              )}
            </FormField>
            <FormField id="sales-customer" label="Customer" required
              hint={customers.length === 0 ? 'No active Customers are available.' : undefined}>
              {(field) => (
                <select {...field} name="customerNo" defaultValue={sale?.customerNo ?? ''} disabled={saving} className="form-input">
                  <option value="" disabled>Select a Customer</option>
                  {sale?.customerNo && !customers.some(({ customerNo }) => customerNo === sale.customerNo) &&
                    <option value={sale.customerNo}>{sale.customerNo} · Current Assignment</option>}
                  {customers.map((customer) => <option key={customer.customerNo} value={customer.customerNo}>
                    {customer.customerNo}{customer.name ? ` · ${customer.name}` : ''}
                  </option>)}
                </select>
              )}
            </FormField>
            <FormField id="sales-employee" label="Employee (Salesperson)" required
              hint={employedOnDate.length === 0 ? 'No active Employees were employed on this Sales Date.' : 'Only Employees employed on the Sales Date are listed.'}>
              {(field) => (
                <select {...field} name="employeeNo" value={selectedIsOffered ? employeeNo : ''} disabled={saving}
                  onChange={(event) => setEmployeeNo(event.target.value)} className="form-input">
                  <option value="" disabled>Select an eligible Employee</option>
                  {keepsCurrentAssignment && sale?.employeeNo && !employedOnDate.some(({ employeeNo: code }) => code === sale.employeeNo) &&
                    <option value={sale.employeeNo}>{sale.employeeNo} · Current Assignment</option>}
                  {employedOnDate.map((employee) => <option key={employee.employeeNo} value={employee.employeeNo}>
                    {employee.employeeNo}{[employee.firstName, employee.lastName].filter(Boolean).join(' ') ? ` · ${[employee.firstName, employee.lastName].filter(Boolean).join(' ')}` : ''}
                  </option>)}
                </select>
              )}
            </FormField>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-meta text-muted">
              {!hasCustomerChoices ? 'Add an active Customer before creating a sale.'
                : !hasEmployeeChoices ? 'Pick a Sales Date on which an Employee was employed.' : ''}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <LinkButton href={LIST_PATH} variant="secondary">Cancel</LinkButton>
              <Button type="submit" pending={saving} disabled={!hasCustomerChoices || !hasEmployeeChoices}>
                {isEditing ? 'Update Sale' : 'Save Sale'}
              </Button>
            </div>
          </div>
        </form>

        <aside aria-labelledby="sale-rules-heading" className="rounded-panel border border-line bg-surface p-4 text-sm sm:p-5">
          <h2 id="sale-rules-heading" className="text-sm font-semibold text-ink">Rights &amp; validation</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
            <li>The Transaction No. is assigned by the system and never changes.</li>
            <li>Only active Customers can be selected.</li>
            <li>The salesperson must have been employed on the Sales Date.</li>
            <li>Line items and their prices are recorded on the Sale Details page.</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
