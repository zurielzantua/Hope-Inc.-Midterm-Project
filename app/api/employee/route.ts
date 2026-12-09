import { handleCreateEmployeeRequest } from '@/lib/employee-mutations';
import { employeeMutationDependencies } from '@/lib/employee-mutations-server';
import { handleEmployeeListRequest } from '@/lib/employee-list';
import { employeeListDependencies } from '@/lib/employee-list-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleEmployeeListRequest(request, employeeListDependencies());
}

export async function POST(request: Request) {
  return handleCreateEmployeeRequest(request, employeeMutationDependencies());
}
