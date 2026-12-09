import { handleEmployeeStatusRequest } from '@/lib/employee-mutations';
import { employeeMutationDependencies } from '@/lib/employee-mutations-server';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ empNo: string }> }) {
  const { empNo } = await params;
  return handleEmployeeStatusRequest(request, empNo, employeeMutationDependencies());
}
