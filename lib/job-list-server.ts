import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import { jobSearchFilter, type JobListRow, type JobRole, type JobStatusFilter } from '@/lib/job-list';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

function nullableString(value: unknown) {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid job record');
}

function mapJob(value: unknown, role: JobRole): JobListRow {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid job record');
  const row = value as Record<string, unknown>;
  if (typeof row.jobcode !== 'string') throw new Error('Invalid job record');
  const job: JobListRow = { jobCode: row.jobcode, description: nullableString(row.jobdesc) };
  if (role !== 'user') {
    if (typeof row.is_deleted !== 'boolean') throw new Error('Invalid job record');
    job.status = row.is_deleted ? 'inactive' : 'active';
    job.stamp = nullableString(row.stamp);
  }
  return job;
}

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

export function jobListDependencies() {
  return {
    getAccess: loadCurrentErpModules,
    async listJobs({ role, status, search }: { role: JobRole; status: JobStatusFilter; search: string }) {
      const table = role === 'user' ? 'job_active' : 'job';
      const columns = role === 'user' ? 'jobcode,jobdesc' : 'jobcode,jobdesc,is_deleted,stamp';
      let query = adminClient().from(table).select(columns);
      if (role !== 'user' && status !== 'all') query = query.eq('is_deleted', status === 'inactive');
      if (search) query = query.or(jobSearchFilter(search));
      const { data, error } = await query.order('jobcode', { ascending: true });
      if (error || !Array.isArray(data)) throw error ?? new Error('Invalid job query result');
      return data.map((row: unknown) => mapJob(row, role));
    },
    async countJobs({ search }: { search: string }) {
      const client = adminClient();
      const count = async (isDeleted: boolean) => {
        let query = client.from('job').select('jobcode', { count: 'exact', head: true }).eq('is_deleted', isDeleted);
        if (search) query = query.or(jobSearchFilter(search));
        const { count: total, error } = await query;
        if (error || typeof total !== 'number') throw error ?? new Error('Invalid job count result');
        return total;
      };
      const [active, inactive] = await Promise.all([count(false), count(true)]);
      return { active, inactive };
    },
  };
}
