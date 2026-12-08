import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';
import type { ErpModule } from '@/lib/auth/erp-modules';

export type JobInput = { jobCode: string; description: string };
export type JobEditInput = Omit<JobInput, 'jobCode'>;
export type JobMutationActor = { userId: string; role: string; modules: ErpModule[]; rights: string[] };

type Dependencies = {
  appOrigin?: string;
  getActor: () => Promise<JobMutationActor | null>;
  createJob: (input: JobInput) => Promise<void>;
  updateJob: (jobCode: string, input: JobEditInput) => Promise<boolean>;
  updateJobStatus: (jobCode: string, isDeleted: boolean) => Promise<boolean>;
};

const JOB_CODE = /^[A-Z0-9]{1,4}$/;
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validDescription(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 &&
    Array.from(value.trim()).length <= 20 && !/[\u0000-\u001f\u007f]/.test(value);
}

function parseJob(value: unknown, includeCode: boolean): JobInput | JobEditInput | null {
  if (!isRecord(value)) return null;
  const expected = includeCode ? ['jobCode', 'description'] : ['description'];
  if (Object.keys(value).length !== expected.length || expected.some((key) => !Object.hasOwn(value, key))) return null;
  if (!validDescription(value.description)) return null;
  const details: JobEditInput = { description: value.description.trim() };
  if (!includeCode) return details;
  if (typeof value.jobCode !== 'string') return null;
  const jobCode = value.jobCode.trim().toUpperCase();
  if (!JOB_CODE.test(jobCode)) return null;
  return { jobCode, ...details };
}

function duplicateJob(error: unknown) {
  return isRecord(error) && error.code === '23505';
}

function blockedByActiveHistory(error: unknown) {
  return isRecord(error) && error.code === 'P0001' && typeof error.message === 'string' &&
    /^Cannot delete job row: \d+ active related record\(s\) still exist\.$/.test(error.message);
}

async function authorizedActor(
  request: Request,
  requiredRight: 'add_job' | 'edit_job' | 'delete_job' | null,
  deps: Dependencies,
) {
  if (!checkRequestOrigin(request, deps.appOrigin).ok || !isJsonRequest(request)) {
    return { response: json(403, { error: 'Request not allowed.' }) };
  }
  let actor: JobMutationActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Human Resources is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if (!['user', 'admin', 'superadmin'].includes(actor.role) ||
      !actor.modules.some(({ code }) => code === 'human_resources') ||
      (requiredRight !== null && !actor.rights.includes(requiredRight))) {
    return { response: json(403, { error: 'You do not have permission to perform this Job action.' }) };
  }
  return { actor };
}

async function readBody(request: Request) {
  try { return await request.json(); }
  catch { return null; }
}

export async function handleCreateJobRequest(request: Request, deps: Dependencies) {
  const access = await authorizedActor(request, 'add_job', deps);
  if ('response' in access) return access.response;
  const input = parseJob(await readBody(request), true);
  if (!input) return json(400, { error: 'Enter a unique job code (1–4 letters or numbers) and description.' });
  try {
    await deps.createJob(input as JobInput);
    return json(201, { saved: true });
  } catch (error) {
    if (duplicateJob(error)) return json(409, { error: 'That job code is already in use.' });
    return json(503, { error: 'Job could not be saved. Try again or contact an administrator.' });
  }
}

export async function handleUpdateJobRequest(request: Request, jobCode: string, deps: Dependencies) {
  const access = await authorizedActor(request, 'edit_job', deps);
  if ('response' in access) return access.response;
  const normalizedCode = typeof jobCode === 'string' ? jobCode.trim().toUpperCase() : '';
  if (!JOB_CODE.test(normalizedCode)) return json(404, { error: 'Job not found.' });
  const input = parseJob(await readBody(request), false);
  if (!input) return json(400, { error: 'Enter a valid job description.' });
  try {
    // Inactive jobs are read-only for every role: restore them first.
    if (!await deps.updateJob(normalizedCode, input as JobEditInput)) {
      return json(404, { error: 'Job not found or inactive. Restore it before editing.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    if (duplicateJob(error)) return json(409, { error: 'The job update conflicts with an existing record.' });
    return json(503, { error: 'Job could not be saved. Try again or contact an administrator.' });
  }
}

export async function handleJobStatusRequest(request: Request, jobCode: string, deps: Dependencies) {
  // The HR rights catalogue has Delete Job but no separate Restore right.
  const access = await authorizedActor(request, null, deps);
  if ('response' in access) return access.response;
  const normalizedCode = typeof jobCode === 'string' ? jobCode.trim().toUpperCase() : '';
  if (!JOB_CODE.test(normalizedCode)) return json(404, { error: 'Job not found.' });
  const body = await readBody(request);
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.isDeleted !== 'boolean') {
    return json(400, { error: 'Choose a valid Job status action.' });
  }
  if (body.isDeleted && !access.actor.rights.includes('delete_job')) {
    return json(403, { error: 'You do not have permission to perform this Job action.' });
  }
  if (!body.isDeleted && access.actor.role === 'user') {
    return json(403, { error: 'Only Admins and Superadmins can restore jobs.' });
  }

  try {
    if (!await deps.updateJobStatus(normalizedCode, body.isDeleted)) {
      return json(404, { error: 'Job not found or its status has changed. Refresh the list.' });
    }
    return json(200, { saved: true });
  } catch (error) {
    if (blockedByActiveHistory(error)) {
      return json(409, {
        code: 'ACTIVE_DEPENDENTS',
        message: 'This job has active Job History records and cannot be deactivated.',
      });
    }
    return json(503, { error: 'Job status could not be changed. Try again or contact an administrator.' });
  }
}
