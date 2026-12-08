import { loadCurrentErpModules } from '@/lib/auth/erp-modules-server';
import type { JobEditInput, JobInput, JobMutationActor } from '@/lib/job-mutations';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

export type JobFormRecord = {
  jobCode: string;
  description: string | null;
  status?: 'active' | 'inactive';
  stamp?: string | null;
};

function adminClient() {
  const { url, key } = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('Server authentication configuration missing');
  return createSupabaseAdminClient(url, secret, key);
}

function mapJob(value: unknown, role: string): JobFormRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid job record');
  const row = value as Record<string, unknown>;
  if (typeof row.jobcode !== 'string' || (row.jobdesc !== null && typeof row.jobdesc !== 'string')) {
    throw new Error('Invalid job record');
  }
  const job: JobFormRecord = { jobCode: row.jobcode, description: row.jobdesc };
  if (role !== 'user') {
    if (typeof row.is_deleted !== 'boolean' || (row.stamp !== null && typeof row.stamp !== 'string')) {
      throw new Error('Invalid job record');
    }
    job.status = row.is_deleted ? 'inactive' : 'active';
    job.stamp = row.stamp;
  }
  return job;
}

export function jobMutationDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor(): Promise<JobMutationActor | null> {
      const access = await loadCurrentErpModules();
      if (!access) return null;
      if (access.unavailable) throw new Error('Human Resources permissions are unavailable');
      return { userId: access.userId, role: access.role, modules: access.modules, rights: access.rights };
    },
    async createJob(input: JobInput) {
      const { error } = await adminClient().from('job').insert({ jobcode: input.jobCode, jobdesc: input.description });
      if (error) throw error;
    },
    async updateJob(jobCode: string, input: JobEditInput) {
      // Inactive rows are never edited, so their DELETE stamp is preserved until a Restore.
      const query = adminClient().from('job').update({ jobdesc: input.description })
        .eq('jobcode', jobCode)
        .eq('is_deleted', false);
      const { data, error } = await query.select('jobcode').maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async updateJobStatus(jobCode: string, isDeleted: boolean) {
      const { data, error } = await adminClient().from('job')
        .update({ is_deleted: isDeleted })
        .eq('jobcode', jobCode)
        .eq('is_deleted', !isDeleted)
        .select('jobcode')
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    async getJobForEdit(jobCode: string, role: string) {
      const userView = role === 'user';
      const { data, error } = await adminClient().from(userView ? 'job_active' : 'job')
        .select(userView ? 'jobcode,jobdesc' : 'jobcode,jobdesc,is_deleted,stamp')
        .eq('jobcode', jobCode)
        .maybeSingle();
      if (error) throw error;
      return data ? mapJob(data, role) : null;
    },
  };
}
