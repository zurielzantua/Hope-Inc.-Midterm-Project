import { authorizeRequest, createSessionClient } from '@/lib/auth/server';
import type { AccessSelection, ModuleAccess, UserRight } from '@/lib/auth/user-rights';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function userRightsDependencies() {
  return {
    appOrigin: process.env.HOPE_APP_URL || (process.env.NODE_ENV === 'production' ? undefined : 'http://127.0.0.1:3000'),
    async getActor() {
      const access = await authorizeRequest();
      if (!access.allowed) return null;
      const client = await createSessionClient();
      const { data, error } = await client.auth.getUser();
      if (error) {
        if ([400, 401, 403].includes(error.status ?? 0)) return null;
        throw error;
      }
      if (!data.user) return null;
      return { userId: data.user.id, role: access.role };
    },
    async loadRights(targetUserId: string): Promise<unknown> {
      const client = await createSessionClient();
      const { data, error } = await client.rpc('get_user_permissions', { p_target_user_id: targetUserId });
      if (error) throw error;
      if (!Array.isArray(data)) return data;
      return data.map((value): UserRight | null => {
        if (!record(value)) return null;
        if (typeof value.module_code !== 'string' || typeof value.module_name !== 'string' ||
            typeof value.right_code !== 'string' || typeof value.right_name !== 'string' ||
            typeof value.is_assigned !== 'boolean') return null;
        const moduleId = Number(value.module_id);
        const rightId = Number(value.right_id);
        return {
          moduleId,
          moduleCode: String(value.module_code),
          moduleName: String(value.module_name),
          rightId,
          rightCode: String(value.right_code),
          rightName: String(value.right_name),
          isAssigned: value.is_assigned,
        };
      }).filter((right): right is UserRight => right !== null);
    },
    async loadModules(targetUserId: string): Promise<unknown> {
      const client = await createSessionClient();
      const { data, error } = await client.rpc('get_user_module_access', { p_target_user_id: targetUserId });
      if (error) throw error;
      if (!Array.isArray(data)) return data;
      return data.map((value): ModuleAccess | null => {
        if (!record(value)) return null;
        if (typeof value.module_code !== 'string' || typeof value.module_name !== 'string' ||
            typeof value.is_enabled !== 'boolean') return null;
        return {
          moduleId: Number(value.module_id),
          moduleCode: String(value.module_code),
          moduleName: String(value.module_name),
          isEnabled: value.is_enabled,
        };
      }).filter((module): module is ModuleAccess => module !== null);
    },
    // Module boxes and rights are saved in one RPC call (one transaction).
    async saveAccess(targetUserId: string, selection: AccessSelection) {
      const client = await createSessionClient();
      const { data, error } = await client.rpc('set_user_access', {
        p_target_user_id: targetUserId,
        p_module_ids: selection.moduleIds,
        p_right_ids: selection.rightIds,
      });
      if (error) throw error;
      return data === true;
    },
  };
}
