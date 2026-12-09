import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import type {
  CreateHistoryInput,
  HistoryDepartmentOption,
  HistoryEmployee,
  HistoryJobOption,
  JobHistoryActor,
  JobHistoryEditRecord,
  JobHistoryRecord,
  JobHistoryRole,
  UpdateHistoryInput,
} from '@/lib/job-history';
import { normalizeSalary } from '@/lib/job-history';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

async function requireHrAccess(requiredRight?: string) {
  const access = await loadCurrentErpModules();
  if (!access || access.unavailable || !['user', 'admin', 'superadmin'].includes(access.role) ||
      !access.modules.some(({ code }) => code === 'human_resources') ||
      (requiredRight && !access.rights.includes(requiredRight))) {
    throw new Error('Human Resources access is unavailable');
  }
  return access;
}

function nullableString(value: unknown) {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid Job History record');
}

function mapEmployee(value: unknown, role: JobHistoryRole): HistoryEmployee {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Employee record');
  const row = value as Record<string, unknown>;
  if (typeof row.empno !== 'string') throw new Error('Invalid Employee record');
  const employee: HistoryEmployee = {
    employeeNo: row.empno,
    firstName: nullableString(row.firstname),
    lastName: nullableString(row.lastname),
  };
  if (role !== 'user') {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Employee record');
    employee.recordStatus = row.is_deleted ? 'inactive' : 'active';
    employee.stamp = nullableString(row.stamp);
  }
  return employee;
}

function mapHistory(value: unknown, role: JobHistoryRole, includeSalary: boolean): JobHistoryRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Job History record');
  const row = value as Record<string, unknown>;
  if (typeof row.jobcode !== 'string' || (row.deptcode !== null && typeof row.deptcode !== 'string') || typeof row.effdate !== 'string') {
    throw new Error('Invalid Job History record');
  }
  const record: JobHistoryRecord = {
    jobCode: row.jobcode,
    jobDescription: null,
    departmentCode: nullableString(row.deptcode),
    departmentName: null,
    effectiveDate: row.effdate,
    isCurrent: false,
  };
  if (includeSalary) {
    if (row.salary === null) record.salary = null;
    else {
      const salary = normalizeSalary(typeof row.salary === 'number' ? String(row.salary) : row.salary);
      if (!salary) throw new Error('Invalid Job History salary');
      record.salary = salary;
    }
  }
  if (role !== 'user') {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Job History record');
    record.recordStatus = row.is_deleted ? 'inactive' : 'active';
    record.stamp = nullableString(row.stamp);
  }
  return record;
}

function mapEditHistory(value: unknown, role: JobHistoryRole, includeSalary: boolean): JobHistoryEditRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Job History record');
  const row = value as Record<string, unknown>;
  if (typeof row.jobcode !== 'string' || (row.deptcode !== null && typeof row.deptcode !== 'string') || typeof row.effdate !== 'string') {
    throw new Error('Invalid Job History record');
  }
  const record: JobHistoryEditRecord = {
    jobCode: row.jobcode,
    departmentCode: nullableString(row.deptcode),
    effectiveDate: row.effdate,
  };
  if (includeSalary) {
    if (row.salary === null) record.salary = null;
    else {
      const salary = normalizeSalary(typeof row.salary === 'number' ? String(row.salary) : row.salary);
      if (!salary) throw new Error('Invalid Job History salary');
      record.salary = salary;
    }
  }
  if (role !== 'user') {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid Job History record');
    record.recordStatus = row.is_deleted ? 'inactive' : 'active';
    record.stamp = nullableString(row.stamp);
  }
  return record;
}

function mapJob(value: unknown): HistoryJobOption {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Job record');
  const row = value as Record<string, unknown>;
  if (typeof row.jobcode !== 'string') throw new Error('Invalid Job record');
  return { jobCode: row.jobcode, description: nullableString(row.jobdesc) };
}

function mapDepartment(value: unknown): HistoryDepartmentOption {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Department record');
  const row = value as Record<string, unknown>;
  if (typeof row.deptcode !== 'string') throw new Error('Invalid Department record');
  return { departmentCode: row.deptcode, name: nullableString(row.deptname) };
}

async function listOptions<T>(table: 'job_active' | 'department_active', columns: string, order: string, mapper: (row: unknown) => T) {
  const { data, error } = await adminClient().from(table).select(columns).order(order, { ascending: true });
  if (error || !Array.isArray(data)) throw error ?? new Error(`Invalid ${table} result`);
  return data.map(mapper);
}

export function jobHistoryDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor(): Promise<JobHistoryActor | null> {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Human Resources permissions are unavailable');
      return access;
    },
    async getEmployee(employeeNo: string, role: JobHistoryRole) {
      const userView = role === 'user';
      const { data, error } = await adminClient().from(userView ? 'employee_active' : 'employee')
        .select(userView ? 'empno,firstname,lastname' : 'empno,firstname,lastname,is_deleted,stamp')
        .eq('empno', employeeNo)
        .maybeSingle();
      if (error) throw error;
      return data ? mapEmployee(data, role) : null;
    },
    async listHistory(employeeNo: string) {
      const access = await requireHrAccess('view_job_history');
      const role = access.role as JobHistoryRole;
      const includeSalary = true;
      const userView = role === 'user';
      const columns = ['empno,jobcode,deptcode,effdate', includeSalary ? 'salary' : '', userView ? '' : 'is_deleted,stamp']
        .filter(Boolean).join(',');
      const { data, error } = await adminClient().from(userView ? 'jobhistory_active' : 'jobhistory')
        .select(columns)
        .eq('empno', employeeNo)
        .order('effdate', { ascending: true })
        .order('jobcode', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Invalid Job History result');
      const records = data.map((row: unknown) => mapHistory(row, role, includeSalary));
      const jobCodes = Array.from(new Set(records.map(({ jobCode }) => jobCode)));
      const departmentCodes = Array.from(new Set(records.map(({ departmentCode }) => departmentCode)
        .filter((code): code is string => code !== null)));
      const [jobs, departments] = await Promise.all([
        jobCodes.length ? adminClient().from(userView ? 'job_active' : 'job').select('jobcode,jobdesc').in('jobcode', jobCodes)
          .then(({ data: rows, error: lookupError }) => {
            if (lookupError || !Array.isArray(rows)) throw lookupError ?? new Error('Invalid Job result');
            return rows.map(mapJob);
          }) : Promise.resolve([] as HistoryJobOption[]),
        departmentCodes.length ? adminClient().from(userView ? 'department_active' : 'department').select('deptcode,deptname').in('deptcode', departmentCodes)
          .then(({ data: rows, error: lookupError }) => {
            if (lookupError || !Array.isArray(rows)) throw lookupError ?? new Error('Invalid Department result');
            return rows.map(mapDepartment);
          }) : Promise.resolve([] as HistoryDepartmentOption[]),
      ]);
      const jobByCode = new Map(jobs.map((job) => [job.jobCode, job.description]));
      const departmentByCode = new Map(departments.map((department) => [department.departmentCode, department.name]));
      return records.map((record) => ({
        ...record,
        jobDescription: jobByCode.get(record.jobCode) ?? null,
        departmentName: record.departmentCode ? departmentByCode.get(record.departmentCode) ?? null : null,
      }));
    },
    async getCurrentPosition(employeeNo: string) {
      await requireHrAccess('view_job_history');
      const { data, error } = await adminClient().from('employee_current_job')
        .select('jobcode,jobdesc,deptcode,deptname,effdate')
        .eq('empno', employeeNo)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const row = data as Record<string, unknown>;
      if (row.jobcode === null && row.effdate === null) return null;
      if (typeof row.jobcode !== 'string' || typeof row.effdate !== 'string') throw new Error('Invalid current employee position');
      return {
        jobCode: row.jobcode,
        jobDescription: nullableString(row.jobdesc),
        departmentCode: nullableString(row.deptcode),
        departmentName: nullableString(row.deptname),
        effectiveDate: row.effdate,
      };
    },
    listActiveJobs() {
      return listOptions('job_active', 'jobcode,jobdesc', 'jobcode', mapJob);
    },
    listActiveDepartments() {
      return listOptions('department_active', 'deptcode,deptname', 'deptcode', mapDepartment);
    },
    async getHistoryForEdit(employeeNo: string, jobCode: string, effectiveDate: string) {
      const access = await requireHrAccess('edit_job_history');
      if (!access.rights.includes('view_job_history')) throw new Error('Human Resources access is unavailable');
      const role = access.role as JobHistoryRole;
      const includeSalary = access.rights.includes('view_job_history');
      const userView = role === 'user';
      const columns = ['jobcode,deptcode,effdate', includeSalary ? 'salary' : '', userView ? '' : 'is_deleted,stamp']
        .filter(Boolean).join(',');
      const { data, error } = await adminClient().from(userView ? 'jobhistory_active' : 'jobhistory')
        .select(columns)
        .eq('empno', employeeNo)
        .eq('jobcode', jobCode)
        .eq('effdate', effectiveDate)
        .maybeSingle();
      if (error) throw error;
      return data ? mapEditHistory(data, role, includeSalary) : null;
    },
    async getHistoryEditStatus(employeeNo: string, jobCode: string, effectiveDate: string) {
      // Only is_deleted is read: no salary, job, department or stamp details.
      await requireHrAccess('edit_job_history');
      const { data, error } = await adminClient().from('jobhistory')
        .select('is_deleted')
        .eq('empno', employeeNo)
        .eq('jobcode', jobCode)
        .eq('effdate', effectiveDate)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return (data as { is_deleted?: unknown }).is_deleted === false ? 'active' as const : 'inactive' as const;
    },
    async isEmployeeActive(employeeNo: string) {
      const { data, error } = await adminClient().from('employee_active').select('empno').eq('empno', employeeNo).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async isJobActive(jobCode: string) {
      const { data, error } = await adminClient().from('job_active').select('jobcode').eq('jobcode', jobCode).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async isDepartmentActive(departmentCode: string) {
      const { data, error } = await adminClient().from('department_active').select('deptcode').eq('deptcode', departmentCode).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async createHistory(employeeNo: string, input: CreateHistoryInput) {
      const { error } = await adminClient().from('jobhistory').insert({
        empno: employeeNo,
        jobcode: input.jobCode,
        deptcode: input.departmentCode,
        effdate: input.effectiveDate,
        salary: input.salary,
      });
      if (error) throw error;
    },
    async updateHistory(employeeNo: string, jobCode: string, effectiveDate: string, input: UpdateHistoryInput) {
      const values: Record<string, string> = {
        jobcode: input.jobCode,
        deptcode: input.departmentCode,
        effdate: input.effectiveDate,
      };
      if (Object.hasOwn(input, 'salary')) values.salary = input.salary!;
      // Inactive rows are never edited, so their DELETE stamp is preserved until a Restore.
      const query = adminClient().from('jobhistory').update(values)
        .eq('empno', employeeNo)
        .eq('jobcode', jobCode)
        .eq('effdate', effectiveDate)
        .eq('is_deleted', false);
      const { data, error } = await query.select('empno').maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async updateHistoryStatus(employeeNo: string, jobCode: string, effectiveDate: string, isDeleted: boolean) {
      const { data, error } = await adminClient().from('jobhistory')
        .update({ is_deleted: isDeleted })
        .eq('empno', employeeNo)
        .eq('jobcode', jobCode)
        .eq('effdate', effectiveDate)
        .eq('is_deleted', !isDeleted)
        .select('empno')
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  };
}
