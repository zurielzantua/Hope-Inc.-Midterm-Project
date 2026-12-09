import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { employeeSearchFilter, type EmployeeCountQuery, type EmployeeListRow, type EmployeeQuery, type EmployeeRole } from '@/lib/employee-list';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function nullableString(value: unknown) {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid employee record');
}

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

function mapEmployee(value: unknown, includeBirthDate: boolean): EmployeeListRow {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid employee record');
  const row = value as Record<string, unknown>;
  if (typeof row.empno !== 'string') throw new Error('Invalid employee record');
  const separationDate = nullableString(row.sepdate);
  const employee: EmployeeListRow = {
    employeeNo: row.empno,
    firstName: nullableString(row.firstname),
    lastName: nullableString(row.lastname),
    gender: nullableString(row.gender),
    hireDate: nullableString(row.hiredate),
    separationDate,
    employmentStatus: separationDate === null ? 'employed' : 'separated',
  };
  if (includeBirthDate) employee.birthDate = nullableString(row.birthdate);
  if (row.is_deleted !== undefined) {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid employee record');
    employee.recordStatus = row.is_deleted ? 'inactive' : 'active';
  }
  if (row.stamp !== undefined) employee.stamp = nullableString(row.stamp);
  return employee;
}

function mapCurrentPosition(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid current employee position');
  const row = value as Record<string, unknown>;
  if (typeof row.empno !== 'string') throw new Error('Invalid current employee position');
  return {
    employeeNo: row.empno,
    currentJobCode: nullableString(row.jobcode),
    currentJobDescription: nullableString(row.jobdesc),
    currentDepartmentCode: nullableString(row.deptcode),
    currentDepartmentName: nullableString(row.deptname),
    currentEffectiveDate: nullableString(row.effdate),
  };
}

export function employeeListDependencies() {
  return {
    getAccess: loadCurrentErpModules,
    async listEmployees({ recordStatus, employmentStatus, search }: EmployeeQuery) {
      const access = await loadCurrentErpModules();
      if (!access || access.unavailable || !['user', 'admin', 'superadmin'].includes(access.role) ||
          !access.modules.some(({ code }) => code === 'human_resources')) {
        throw new Error('Human Resources access is unavailable');
      }
      const role = access.role as EmployeeRole;
      const includeBirthDate = role === 'admin' || role === 'superadmin';
      const includeCurrentPosition = access.rights.includes('view_job_history');
      const userView = role === 'user';
      const table = userView ? 'employee_active' : 'employee';
      const columns = userView
        ? 'empno,firstname,lastname,gender,hiredate,sepdate'
        : 'empno,firstname,lastname,gender,birthdate,hiredate,sepdate,is_deleted,stamp';
      let query = adminClient().from(table).select(columns);
      if (!userView && recordStatus !== 'all') query = query.eq('is_deleted', recordStatus === 'inactive');
      if (employmentStatus === 'employed') query = query.is('sepdate', null);
      if (employmentStatus === 'separated') query = query.not('sepdate', 'is', null);
      if (search) query = query.or(employeeSearchFilter(search));
      const { data, error } = await query.order('empno', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Invalid employee query result');

      const employees = data.map((row: unknown) => mapEmployee(row, includeBirthDate));
      if (!includeCurrentPosition || employees.length === 0) return employees;

      const employeeNos = employees.map(({ employeeNo }) => employeeNo);
      const { data: positions, error: positionError } = await adminClient().from('employee_current_job')
        .select('empno,jobcode,jobdesc,deptcode,deptname,effdate')
        .in('empno', employeeNos);
      if (positionError || !Array.isArray(positions)) throw positionError ?? new Error('Invalid current-position result');

      const currentByEmployee = new Map<string, ReturnType<typeof mapCurrentPosition>>();
      for (const rawPosition of positions) {
        const position = mapCurrentPosition(rawPosition);
        if (currentByEmployee.has(position.employeeNo)) throw new Error('Duplicate current position');
        currentByEmployee.set(position.employeeNo, position);
      }
      return employees.map((employee) => ({
        ...employee,
        ...(currentByEmployee.get(employee.employeeNo) ?? {
          employeeNo: employee.employeeNo,
          currentJobCode: null,
          currentJobDescription: null,
          currentDepartmentCode: null,
          currentDepartmentName: null,
          currentEffectiveDate: null,
        }),
      }));
    },
    async countEmployees({ search, employmentStatus }: EmployeeCountQuery) {
      const client = adminClient();
      const count = async (isDeleted: boolean) => {
        let query = client.from('employee').select('empno', { count: 'exact', head: true }).eq('is_deleted', isDeleted);
        if (employmentStatus === 'employed') query = query.is('sepdate', null);
        if (employmentStatus === 'separated') query = query.not('sepdate', 'is', null);
        if (search) query = query.or(employeeSearchFilter(search));
        const { count: total, error } = await query;
        if (error || typeof total !== 'number') throw error ?? new Error('Invalid employee count result');
        return total;
      };
      const [active, inactive] = await Promise.all([count(false), count(true)]);
      return { active, inactive };
    },
  };
}
