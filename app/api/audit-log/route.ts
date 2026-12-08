import { handleAuditLogRequest } from '@/lib/audit-log';
import { auditLogDependencies } from '@/lib/audit-log-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleAuditLogRequest(request, auditLogDependencies());
}
