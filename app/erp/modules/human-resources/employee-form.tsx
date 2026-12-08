'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { EmployeeFormRecord } from '@/lib/employee-mutations-server';
import { BIRTH_AFTER_HIRE_MESSAGE, SEPARATION_BEFORE_HIRE_MESSAGE } from '@/lib/employee-mutations';

type EmployeeFormProps = { mode: 'add' | 'edit'; role: string; employee?: EmployeeFormRecord };

export function EmployeeForm({ mode, role, employee }: EmployeeFormProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isEdit = mode === 'edit';
  const isManager = role === 'admin' || role === 'superadmin';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const details = {
      firstName: String(form.get('firstName') ?? ''),
      lastName: String(form.get('lastName') ?? ''),
      gender: String(form.get('gender') ?? ''),
      hireDate: String(form.get('hireDate') ?? ''),
      separationDate: String(form.get('separationDate') ?? ''),
      ...(isManager ? { birthDate: String(form.get('birthDate') ?? '') } : {}),
    };
    const body = isEdit ? details : { employeeNo: String(form.get('employeeNo') ?? ''), ...details };
    // Same date-order rules as the server (guide §4.2), checked before sending.
    const dateError = details.hireDate && details.separationDate && details.separationDate < details.hireDate
      ? SEPARATION_BEFORE_HIRE_MESSAGE
      : details.hireDate && details.birthDate && details.birthDate > details.hireDate ? BIRTH_AFTER_HIRE_MESSAGE : '';
    if (dateError) {
      setError(dateError);
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(isEdit
        ? `/api/employee/${encodeURIComponent(employee?.employeeNo ?? '')}`
        : '/api/employee', {
        method: isEdit ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : 'Employee could not be saved. Try again.');
        return;
      }
      router.replace(`/erp/modules/human-resources/employees?notice=${mode === 'add' ? 'created' : 'updated'}`);
    } catch {
      setError('Employee could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">Human Resources / Employees</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">{isEdit ? 'Edit Employee' : 'Add Employee'}</h1>
        <p className="mt-2 text-sm text-muted">Record the employee details. Separation is distinct from soft deletion.</p>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <form onSubmit={submit} className="rounded-md border border-line bg-surface p-5 shadow-soft sm:p-7">
          <h2 className="border-b border-line pb-3 text-lg font-bold text-navy">Employee information</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="employeeNo" className="mb-1 block text-sm font-medium text-ink">Employee No. *</label>
              <input id="employeeNo" name="employeeNo" required minLength={1} maxLength={5} pattern="[A-Za-z0-9-]{1,5}"
                readOnly={isEdit} defaultValue={employee?.employeeNo ?? ''} placeholder="e.g. E-004" className="form-input" />
            </div>
            <div>
              <label htmlFor="gender" className="mb-1 block text-sm font-medium text-ink">Gender *</label>
              <select id="gender" name="gender" required defaultValue={employee?.gender ?? ''} className="form-input">
                <option value="" disabled>Select gender</option>
                <option value="F">Female</option>
                <option value="M">Male</option>
              </select>
            </div>
            <div>
              <label htmlFor="firstName" className="mb-1 block text-sm font-medium text-ink">First Name *</label>
              <input id="firstName" name="firstName" required maxLength={15} defaultValue={employee?.firstName ?? ''}
                placeholder="First name" className="form-input" />
            </div>
            <div>
              <label htmlFor="lastName" className="mb-1 block text-sm font-medium text-ink">Last Name *</label>
              <input id="lastName" name="lastName" required maxLength={15} defaultValue={employee?.lastName ?? ''}
                placeholder="Last name" className="form-input" />
            </div>
            {isManager && (
              <div>
                <label htmlFor="birthDate" className="mb-1 block text-sm font-medium text-ink">Birth Date</label>
                <input id="birthDate" name="birthDate" type="date" defaultValue={employee?.birthDate ?? ''} className="form-input" />
              </div>
            )}
            <div>
              <label htmlFor="hireDate" className="mb-1 block text-sm font-medium text-ink">Hire Date *</label>
              <input id="hireDate" name="hireDate" type="date" required defaultValue={employee?.hireDate ?? ''} className="form-input" />
            </div>
            <div>
              <label htmlFor="separationDate" className="mb-1 block text-sm font-medium text-ink">Separation Date</label>
              <input id="separationDate" name="separationDate" type="date" defaultValue={employee?.separationDate ?? ''} className="form-input" />
            </div>
          </div>

          {isEdit && isManager && employee && (
            <section aria-label="Employee record status" className="mt-5 rounded-md border border-line bg-cloud p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Record Status / Stamp (system generated)</h3>
              <p className="mt-2 text-sm font-semibold text-ink">{employee.recordStatus === 'inactive' ? 'Inactive' : 'Active'}</p>
              <p className="mt-1 text-sm text-muted">{employee.stamp || '—'}</p>
            </section>
          )}

          {!isManager && (
            <p className="mt-4 rounded-md border border-line bg-cloud px-4 py-3 text-sm text-muted">
              Birth Date is restricted to Admin and Superadmin accounts.
            </p>
          )}

          {error && <p role="alert" className="mt-5 rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-ink">{error}</p>}

          <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
            <Link href="/erp/modules/human-resources/employees" className="button-secondary">Cancel</Link>
            <button type="submit" disabled={saving} className="button-primary disabled:cursor-wait disabled:opacity-60">
              {saving ? 'Saving…' : isEdit ? 'Save Employee' : 'Add Employee'}
            </button>
          </div>
        </form>

        <aside className="h-fit rounded-md border border-teal/20 bg-teal/5 p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-teal">Rights &amp; validation</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink">
            <li>This form requires the assigned Add or Edit Employee right.</li>
            <li>Employee No. is unique and cannot be changed after creation.</li>
            <li>Separation Date cannot precede Hire Date; soft deletion is a separate action.</li>
            <li>Status and Stamp are generated by the system and cannot be edited here.</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
