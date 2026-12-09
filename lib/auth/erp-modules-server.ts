import { authorizeRequest, createSessionClient } from '@/lib/auth/server';
import { getVisibleErpModules, type ErpModule } from '@/lib/auth/erp-modules';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

export type ErpModuleAccess = {
  userId: string;
  role: string;
  modules: ErpModule[];
  rights: string[];
  unavailable: boolean;
};

function unavailable(userId: string, role: string): ErpModuleAccess {
  return { userId, role, modules: [], rights: [], unavailable: true };
}

// Guide §1.2 / Figs. 6-7: Superadmin can do everything and Admin manages all modules,
// so both roles receive every active module and right in the catalogue. Users keep the
// rights assigned to them in user_permission. The role comes from the server-verified
// session (authorizeRequest), never from the client. Admin still cannot see or change
// Superadmin accounts; that rule lives in User Management, not here.
export function hasAllErpRights(role: string) {
  return role === 'admin' || role === 'superadmin';
}

export async function loadCurrentErpModules(): Promise<ErpModuleAccess | null> {
  const access = await authorizeRequest();
  if (!access.allowed) return null;

  const sessionClient = await createSessionClient();
  const { data: authData, error: authError } = await sessionClient.auth.getUser();
  if (authError || !authData.user) return null;
  const userId = authData.user.id;
  let adminClient: ReturnType<typeof createSupabaseAdminClient>;
  try {
    const { url, key } = getSupabaseConfig();
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return unavailable(userId, access.role);
    adminClient = createSupabaseAdminClient(url, secret, key);
  } catch {
    return unavailable(userId, access.role);
  }

  const positiveIds = (values: unknown[]) => Array.from(new Set(values
    .filter((value): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0)));

  let rightQuery = adminClient
    .from('right_catalog')
    .select('right_id,module_id,right_code');
  // Guide §3.8: a User's ticked module boxes (user_module_access) decide which
  // modules they may open and view; their action rights (user_permission)
  // decide what they may do there. A module can be on with no rights
  // (view only). An active right always implies its module.
  let grantedModuleIds: number[] = [];
  if (!hasAllErpRights(access.role)) {
    const [{ data: assignments, error: assignmentError }, { data: moduleAccess, error: moduleAccessError }] = await Promise.all([
      adminClient
        .from('user_permission')
        .select('right_id')
        .eq('auth_user_id', userId)
        .eq('is_deleted', false),
      adminClient
        .from('user_module_access')
        .select('module_id')
        .eq('auth_user_id', userId)
        .eq('is_deleted', false),
    ]);
    if (assignmentError || moduleAccessError) return unavailable(userId, access.role);

    const rightIds = positiveIds((assignments ?? []).map((assignment) => assignment.right_id));
    grantedModuleIds = positiveIds((moduleAccess ?? []).map((row) => row.module_id));
    if (rightIds.length === 0 && grantedModuleIds.length === 0) {
      return { userId, role: access.role, modules: [], rights: [], unavailable: false };
    }
    // No rights: query an impossible id so the catalogue lookup returns none.
    rightQuery = rightQuery.in('right_id', rightIds.length > 0 ? rightIds : [0]);
  }

  const { data: rights, error: rightError } = await rightQuery.eq('is_deleted', false);
  if (rightError) return unavailable(userId, access.role);

  const moduleIds = positiveIds([...grantedModuleIds, ...(rights ?? []).map((right) => right.module_id)]);
  if (moduleIds.length === 0) return { userId, role: access.role, modules: [], rights: [], unavailable: false };

  const { data: modules, error: moduleError } = await adminClient
    .from('module')
    .select('module_id,module_code')
    .in('module_id', moduleIds)
    .eq('is_deleted', false);
  if (moduleError) return unavailable(userId, access.role);

  const activeModules = modules ?? [];
  const assignedCodes = Array.from(new Set(activeModules
    .map((module) => module.module_code)
    .filter((moduleCode): moduleCode is string => typeof moduleCode === 'string')));
  const visibleModules = getVisibleErpModules(assignedCodes);
  const visibleModuleIds = new Set(activeModules
    .filter((module) => visibleModules.some(({ code }) => code === module.module_code))
    .map((module) => module.module_id));
  const assignedRights = Array.from(new Set((rights ?? [])
    .filter((right) => visibleModuleIds.has(right.module_id) && typeof right.right_code === 'string')
    .map((right) => right.right_code)));
  return { userId, role: access.role, modules: visibleModules, rights: assignedRights, unavailable: false };
}
