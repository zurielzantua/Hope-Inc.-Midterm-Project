import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import type { EmployeeEditInput, EmployeeInput, EmployeeMutationActor } from '@/lib/employee-mutations';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

export type EmployeeFormRecord = {
  employeeNo: string;
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  hireDate: string | null;
  separationDate: string | null;
  birthDate?: string | null;
  recordStatus?: 'active' | 'inactive';
  stamp?: string | null;
};

function nullableString(value: unknown) {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid employee record');
}

function mapEmployee(value: unknown, role: string): EmployeeFormRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid employee record');
  const row = value as Record<string, unknown>;
  if (typeof row.empno !== 'string') throw new Error('Invalid employee record');
  const employee: EmployeeFormRecord = {
    employeeNo: row.empno,
    firstName: nullableString(row.firstname),
    lastName: nullableString(row.lastname),
    gender: nullableString(row.gender),
    hireDate: nullableString(row.hiredate),
    separationDate: nullableString(row.sepdate),
  };
  if (role === 'admin' || role === 'superadmin') {
    employee.birthDate = nullableString(row.birthdate);
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid employee record');
    employee.recordStatus = row.is_deleted ? 'inactive' : 'active';
    employee.stamp = nullableString(row.stamp);
  }
  return employee;
}

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

export function employeeMutationDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor(): Promise<EmployeeMutationActor | null> {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Human Resources permissions are unavailable');
      return { userId: access.userId, role: access.role, modules: access.modules, rights: access.rights };
    },
    async createEmployee(input: EmployeeInput) {
      const { error } = await adminClient().from('employee').insert({
        empno: input.employeeNo,
        firstname: input.firstName,
        lastname: input.lastName,
        gender: input.gender,
        birthdate: input.birthDate ?? null,
        hiredate: input.hireDate,
        sepdate: input.separationDate,
      });
      if (error) throw error;
    },
    async updateEmployee(employeeNo: string, input: EmployeeEditInput, role: string) {
      const values: Record<string, string | null> = {
        firstname: input.firstName,
        lastname: input.lastName,
        gender: input.gender,
        hiredate: input.hireDate,
        sepdate: input.separationDate,
      };
      if ((role === 'admin' || role === 'superadmin') && Object.hasOwn(input, 'birthDate')) {
        values.birthdate = input.birthDate ?? null;
      }
      // Inactive rows are never edited, so their DELETE stamp is preserved until a Restore.
      const query = adminClient().from('employee').update(values)
        .eq('empno', employeeNo)
        .eq('is_deleted', false);
      const { data, error } = await query.select('empno').maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async updateEmployeeStatus(employeeNo: string, isDeleted: boolean) {
      const { data, error } = await adminClient().from('employee')
        .update({ is_deleted: isDeleted })
        .eq('empno', employeeNo)
        .eq('is_deleted', !isDeleted)
        .select('empno')
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async getEmployeeForEdit(employeeNo: string, role: string) {
      const isManager = role === 'admin' || role === 'superadmin';
      const { data, error } = await adminClient().from(isManager ? 'employee' : 'employee_active')
        .select(isManager
          ? 'empno,firstname,lastname,gender,birthdate,hiredate,sepdate,is_deleted,stamp'
          : 'empno,firstname,lastname,gender,hiredate,sepdate')
        .eq('empno', employeeNo)
        .maybeSingle();
      if (error) throw error;
      return data ? mapEmployee(data, role) : null;
    },
  };
}
