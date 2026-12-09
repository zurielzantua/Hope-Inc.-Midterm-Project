import { checkRequestOrigin, isJsonRequest } from '@/lib/auth/request-origin';

export type UserRight = {
  moduleId: number;
  moduleCode: string;
  moduleName: string;
  rightId: number;
  rightCode: string;
  rightName: string;
  isAssigned: boolean;
};

export type RightsModule = {
  moduleId: number;
  moduleCode: string;
  moduleName: string;
  rights: UserRight[];
};

// Guide §3.8: a ticked module box switches the module on (the person may open
// and view it); the rights under it decide what they may do there.
export type ModuleAccess = {
  moduleId: number;
  moduleCode: string;
  moduleName: string;
  isEnabled: boolean;
};

export type AccessSelection = { moduleIds: number[]; rightIds: number[] };

type RightsActor = { userId: string; role: string };
type RightsDependencies = {
  appOrigin?: string;
  getActor: () => Promise<RightsActor | null>;
  loadRights: (targetUserId: string) => Promise<unknown>;
  loadModules: (targetUserId: string) => Promise<unknown>;
  saveAccess: (targetUserId: string, selection: AccessSelection) => Promise<boolean>;
};

const MODULE_NAMES = new Map([
  ['customer', 'Customer'],
  ['product', 'Product'],
  ['human_resources', 'Human Resources'],
  ['sales', 'Sales'],
  ['reports', 'Reports'],
]);
const MODULE_ORDER = Array.from(MODULE_NAMES.keys());
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (status: number, body: Record<string, unknown>) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUserRight(value: unknown): value is UserRight {
  if (!isRecord(value)) return false;
  return Number.isSafeInteger(value.moduleId) && Number(value.moduleId) > 0 &&
    typeof value.moduleCode === 'string' && MODULE_NAMES.get(value.moduleCode) === value.moduleName &&
    Number.isSafeInteger(value.rightId) && Number(value.rightId) > 0 &&
    typeof value.rightCode === 'string' && typeof value.rightName === 'string' &&
    typeof value.isAssigned === 'boolean';
}

function completeRightsCatalog(value: unknown): value is UserRight[] {
  if (!Array.isArray(value) || value.length !== 36 || !value.every(isUserRight)) return false;
  if (new Set(value.map((right) => right.rightId)).size !== 36) return false;
  return MODULE_ORDER.every((moduleCode) => value.some((right) => right.moduleCode === moduleCode));
}

function isModuleAccess(value: unknown): value is ModuleAccess {
  if (!isRecord(value)) return false;
  return Number.isSafeInteger(value.moduleId) && Number(value.moduleId) > 0 &&
    typeof value.moduleCode === 'string' && MODULE_NAMES.get(value.moduleCode) === value.moduleName &&
    typeof value.isEnabled === 'boolean';
}

function completeModuleList(value: unknown, rights: readonly UserRight[]): value is ModuleAccess[] {
  if (!Array.isArray(value) || value.length !== MODULE_ORDER.length || !value.every(isModuleAccess)) return false;
  if (!MODULE_ORDER.every((moduleCode) => value.some((module) => module.moduleCode === moduleCode))) return false;
  return rights.every((right) => value.some((module) => module.moduleId === right.moduleId && module.moduleCode === right.moduleCode));
}

function validIdList(value: unknown, max: number): value is number[] {
  return Array.isArray(value) && value.length <= max &&
    value.every((id) => Number.isSafeInteger(id) && Number(id) > 0) &&
    new Set(value).size === value.length;
}

function allowedWrite(request: Request, appOrigin?: string) {
  return checkRequestOrigin(request, appOrigin).ok && isJsonRequest(request);
}

function rpcError(error: unknown) {
  if (!isRecord(error)) return json(503, { error: 'Rights Management is temporarily unavailable.' });
  const message = typeof error.message === 'string' ? error.message : '';
  if (error.code === 'PGRST202' || error.code === '42883' ||
      (error.code === '42501' && /permission denied for function/i.test(message)) ||
      (error.status === 404 && /could not find the function|does not exist/i.test(message))) {
    return json(503, { error: 'Rights Management requires a database update that is not available yet.' });
  }
  if (error.code === '22023') return json(400, { error: 'Choose permissions from the available list.' });
  if (error.code === 'P0002') return json(404, { error: 'This account is not available for Rights Management.' });
  if (error.code === '42501') return json(403, { error: 'You cannot manage permissions for this account.' });
  return json(503, { error: 'Rights Management is temporarily unavailable.' });
}

export function groupRights(rights: readonly UserRight[]): RightsModule[] {
  const modules = new Map<string, RightsModule>();
  for (const right of rights) {
    let module = modules.get(right.moduleCode);
    if (!module) {
      module = { moduleId: right.moduleId, moduleCode: right.moduleCode, moduleName: right.moduleName, rights: [] };
      modules.set(right.moduleCode, module);
    }
    module.rights.push(right);
  }
  return Array.from(modules.values()).sort((a, b) => MODULE_ORDER.indexOf(a.moduleCode) - MODULE_ORDER.indexOf(b.moduleCode));
}

export function setRightsSelection(current: readonly number[], rightIds: readonly number[], selected: boolean): number[] {
  const next = new Set(current);
  for (const rightId of rightIds) {
    if (selected) next.add(rightId);
    else next.delete(rightId);
  }
  return Array.from(next).sort((a, b) => a - b);
}

function sorted(values: Iterable<number>) {
  return Array.from(new Set(values)).sort((a, b) => a - b);
}

// Initial dialog state: enabled modules plus assigned rights. A module that
// still holds a right is treated as on even if the module row is missing.
export function initialAccessSelection(modules: readonly ModuleAccess[], rights: readonly UserRight[]): AccessSelection {
  const rightIds = rights.filter((right) => right.isAssigned).map((right) => right.rightId);
  const moduleIds = [
    ...modules.filter((module) => module.isEnabled).map((module) => module.moduleId),
    ...rights.filter((right) => right.isAssigned).map((right) => right.moduleId),
  ];
  return { moduleIds: sorted(moduleIds), rightIds: sorted(rightIds) };
}

// Module box: ticking switches the module on without granting any action;
// unticking switches it off and clears every right under it.
export function setModuleEnabled(
  selection: AccessSelection, moduleId: number, moduleRightIds: readonly number[], enabled: boolean,
): AccessSelection {
  if (enabled) return { moduleIds: sorted([...selection.moduleIds, moduleId]), rightIds: sorted(selection.rightIds) };
  const removed = new Set(moduleRightIds);
  return {
    moduleIds: sorted(selection.moduleIds.filter((id) => id !== moduleId)),
    rightIds: sorted(selection.rightIds.filter((id) => !removed.has(id))),
  };
}

// All: module on with every right. None: module off with no rights.
export function setModuleAll(
  selection: AccessSelection, moduleId: number, moduleRightIds: readonly number[], selected: boolean,
): AccessSelection {
  if (!selected) return setModuleEnabled(selection, moduleId, moduleRightIds, false);
  return {
    moduleIds: sorted([...selection.moduleIds, moduleId]),
    rightIds: setRightsSelection(selection.rightIds, moduleRightIds, true),
  };
}

// A single right; ticking one also switches its module on.
export function setRightSelected(
  selection: AccessSelection, moduleId: number, rightId: number, selected: boolean,
): AccessSelection {
  return {
    moduleIds: selected ? sorted([...selection.moduleIds, moduleId]) : sorted(selection.moduleIds),
    rightIds: setRightsSelection(selection.rightIds, [rightId], selected),
  };
}

export function getModuleSelection(rightIds: readonly number[], selectedIds: readonly number[]) {
  const selected = new Set(selectedIds);
  const selectedCount = rightIds.filter((rightId) => selected.has(rightId)).length;
  return {
    checked: rightIds.length > 0 && selectedCount === rightIds.length,
    indeterminate: selectedCount > 0 && selectedCount < rightIds.length,
  };
}

/** Escape closes the Rights dialog, except while a save is in flight. */
export function closesRightsDialog(key: string, saving: boolean) {
  return key === 'Escape' && !saving;
}

/**
 * Guide §3.8: Rights are an action on User rows; Admins and the Superadmin already hold every right.
 * The rights RPCs enforce the same rule (can_manage_user_permissions accepts User targets only).
 */
export function showsRightsAction(target: { roleCode: string; isDeleted: boolean }) {
  return target.roleCode === 'user' && !target.isDeleted;
}

async function getManager(deps: RightsDependencies) {
  let actor: RightsActor | null;
  try { actor = await deps.getActor(); }
  catch { return { response: json(503, { error: 'Rights Management is temporarily unavailable.' }) }; }
  if (!actor) return { response: json(401, { error: 'Sign in to continue.' }) };
  if ((actor.role !== 'admin' && actor.role !== 'superadmin') || !UUID.test(actor.userId)) {
    return { response: json(403, { error: 'You cannot access Rights Management.' }) };
  }
  return { actor };
}

export async function handleReadUserRights(request: Request, deps: RightsDependencies) {
  let targetUserId: string | null;
  try { targetUserId = new URL(request.url).searchParams.get('userId'); }
  catch { return json(400, { error: 'Enter a valid user ID.' }); }
  if (!targetUserId || !UUID.test(targetUserId)) return json(400, { error: 'Enter a valid user ID.' });

  const manager = await getManager(deps);
  if ('response' in manager) return manager.response;
  try {
    const target = targetUserId.toLowerCase();
    const rights = await deps.loadRights(target);
    if (!completeRightsCatalog(rights)) return json(503, { error: 'The permission catalogue is incomplete.' });
    const modules = await deps.loadModules(target);
    if (!completeModuleList(modules, rights)) return json(503, { error: 'The module list is incomplete.' });
    return json(200, { rights, modules });
  } catch (error) {
    return rpcError(error);
  }
}

export async function handleSaveUserRights(request: Request, deps: RightsDependencies) {
  try {
    if (!allowedWrite(request, deps.appOrigin)) return json(403, { error: 'Request not allowed.' });
  } catch {
    return json(403, { error: 'Request not allowed.' });
  }

  const manager = await getManager(deps);
  if ('response' in manager) return manager.response;

  let body: unknown;
  try { body = await request.json(); }
  catch { return json(400, { error: 'Enter a valid permission update.' }); }
  if (!isRecord(body) || Object.keys(body).length !== 3 ||
      typeof body.userId !== 'string' || !UUID.test(body.userId) ||
      !validIdList(body.moduleIds, MODULE_ORDER.length) ||
      !validIdList(body.rightIds, 36)) {
    return json(400, { error: 'Enter a valid permission update.' });
  }

  try {
    const saved = await deps.saveAccess(body.userId.toLowerCase(), {
      moduleIds: body.moduleIds,
      rightIds: body.rightIds,
    });
    if (!saved) return json(503, { error: 'Rights Management did not save the requested changes.' });
    return json(200, { saved: true });
  } catch (error) {
    return rpcError(error);
  }
}
