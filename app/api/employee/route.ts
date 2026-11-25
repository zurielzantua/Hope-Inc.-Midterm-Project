import { handleEmployeeListRequest } from '@/lib/employee-list';
import { employeeListDependencies } from '@/lib/employee-list-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleEmployeeListRequest(request, employeeListDependencies());
}
