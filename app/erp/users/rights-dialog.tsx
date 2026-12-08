'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog, Notice } from '@/app/ui';
import {
  groupRights,
  closesRightsDialog,
  initialAccessSelection,
  setModuleAll,
  setModuleEnabled,
  setRightSelected,
  type AccessSelection,
  type ModuleAccess,
  type UserRight,
} from '@/lib/auth/user-rights';

type RightsTarget = {
  authUserId: string;
  firstName: string;
  lastName: string;
  roleName: string;
};

type Props = {
  user: RightsTarget;
  onClose: () => void;
  // Called after a successful save. The parent closes the dialog, shows the
  // success message and reloads the user list (prototype saveUmRights()).
  onSaved: () => void;
};

function getError(status: number) {
  if (status === 400) return 'The permission selection is invalid. Reload the list and try again.';
  if (status === 401 || status === 403) return 'Your session does not allow permission changes for this account.';
  if (status === 404) return 'This account is no longer available for Rights Management.';
  if (status === 503) return 'Rights Management is temporarily unavailable. Please try again later.';
  return 'Rights Management could not complete the request.';
}

export function RightsDialog({ user, onClose, onSaved }: Props) {
  const [rights, setRights] = useState<UserRight[]>([]);
  const [selection, setSelection] = useState<AccessSelection>({ moduleIds: [], rightIds: [] });
  const [original, setOriginal] = useState<AccessSelection>(selection);
  const [reviewing, setReviewing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const modules = useMemo(() => groupRights(rights), [rights]);
  const selected = useMemo(() => new Set(selection.rightIds), [selection.rightIds]);
  const enabledModules = useMemo(() => new Set(selection.moduleIds), [selection.moduleIds]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const permissions = modules.flatMap((module) => [
    { label: `${module.moduleName} module access`,
      before: original.moduleIds.includes(module.moduleId), after: enabledModules.has(module.moduleId) },
    ...module.rights.map((right) => ({
      label: right.rightName, before: original.rightIds.includes(right.rightId), after: selected.has(right.rightId),
    })),
  ]);
  const granted = permissions.filter(({ before, after }) => !before && after).map(({ label }) => label);
  const removed = permissions.filter(({ before, after }) => before && !after).map(({ label }) => label);
  const dirty = granted.length > 0 || removed.length > 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    headingRef.current?.focus();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      setSaveError('');
      try {
        const response = await fetch(`/api/user-management/rights?userId=${encodeURIComponent(user.authUserId)}`, { cache: 'no-store' });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(String(response.status));
        if (!body || typeof body !== 'object' || !('rights' in body) || !Array.isArray(body.rights) || body.rights.length !== 36 ||
            !('modules' in body) || !Array.isArray(body.modules) || body.modules.length !== 5) {
          throw new Error('503');
        }
        if (!active) return;
        const loadedRights = body.rights as UserRight[];
        setRights(loadedRights);
        const initial = initialAccessSelection(body.modules as ModuleAccess[], loadedRights);
        setOriginal(initial);
        setSelection(initial);
      } catch (reason) {
        if (!active) return;
        const status = reason instanceof Error && /^\d+$/.test(reason.message) ? Number(reason.message) : 503;
        setLoadError(getError(status));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [user.authUserId, reloadKey]);

  function toggleModule(moduleId: number, moduleRights: UserRight[], enabled: boolean) {
    setSelection((current) => setModuleEnabled(current, moduleId, moduleRights.map((right) => right.rightId), enabled));
    setSaveError('');
  }

  function selectAllInModule(moduleId: number, moduleRights: UserRight[], selectedAll: boolean) {
    setSelection((current) => setModuleAll(current, moduleId, moduleRights.map((right) => right.rightId), selectedAll));
    setSaveError('');
  }

  function setRight(moduleId: number, rightId: number, checked: boolean) {
    setSelection((current) => setRightSelected(current, moduleId, rightId, checked));
    setSaveError('');
  }

  async function saveRights() {
    if (loading || saving || loadError) return;
    setSaving(true);
    setSaveError('');
    try {
      const response = await fetch('/api/user-management/rights', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ userId: user.authUserId, moduleIds: selection.moduleIds, rightIds: selection.rightIds }),
      });
      if (!response.ok) throw new Error(String(response.status));
      onSaved();
    } catch (reason) {
      const status = reason instanceof Error && /^\d+$/.test(reason.message) ? Number(reason.message) : 503;
      setSaveError(getError(status));
    } finally {
      setSaving(false);
    }
  }

  return (
      <dialog
        aria-modal="true"
        aria-labelledby="rights-dialog-title"
        aria-busy={loading || saving}
        ref={dialogRef}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          if (closesRightsDialog('Escape', saving)) onClose();
        }}
        className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-4xl overflow-hidden rounded-panel border border-line bg-surface text-ink shadow-overlay backdrop:bg-nav/50"
      >
        <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
        <header className="border-b border-line px-4 py-3 sm:px-6">
          <h2 id="rights-dialog-title" ref={headingRef} tabIndex={-1} className="text-section">Manage access rights</h2>
          <p className="mt-1 text-sm text-muted">{user.firstName} {user.lastName} · {user.roleName}</p>
        </header>

        <div className="overflow-y-auto p-4 sm:p-6">
          <p className="mb-4 rounded-md bg-cloud px-3 py-2 text-sm text-muted">
            Five modules · 36 action rights total. Tick a module to let this person open and view it;
            the boxes under it decide what they may do there.
          </p>

          {loading && <p role="status" className="py-8 text-center text-sm text-muted">Loading permissions…</p>}
          {!loading && loadError && (
            <div role="alert" className="rounded-md border border-error/30 bg-error/10 p-4 text-sm text-ink">
              <p>{loadError}</p>
              <button type="button" className="mt-3 font-semibold text-navy underline" onClick={() => setReloadKey((key) => key + 1)} disabled={saving}>Try again</button>
            </div>
          )}

          {!loading && !loadError && (
            <div className="space-y-3">
              {modules.map((module) => {
                const moduleOn = enabledModules.has(module.moduleId);
                const selectedCount = module.rights.filter((right) => selected.has(right.rightId)).length;
                return (
                  <section key={module.moduleCode} aria-labelledby={`rights-module-${module.moduleCode}`} className="rounded-md bg-cloud p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex min-h-10 items-center gap-2 font-semibold text-navy">
                        <input
                          type="checkbox"
                          checked={moduleOn}
                          aria-label={`${module.moduleName} module access`}
                          disabled={saving}
                          onChange={(event) => toggleModule(module.moduleId, module.rights, event.target.checked)}
                          className="size-4 accent-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/40"
                        />
                        <span id={`rights-module-${module.moduleCode}`}>{module.moduleName}</span>
                      </label>
                      <div className="flex items-center gap-2 text-sm font-semibold text-navy">
                        <button type="button" className="button-link" aria-label={`Enable ${module.moduleName} and select all actions`} onClick={() => selectAllInModule(module.moduleId, module.rights, true)} disabled={saving}>All</button>
                        <button type="button" className="button-link" aria-label={`Disable ${module.moduleName} and clear all actions`} onClick={() => selectAllInModule(module.moduleId, module.rights, false)} disabled={saving}>None</button>
                      </div>
                    </div>
                    <p className="text-meta text-muted">{moduleOn ? 'Module access enabled' : 'Module access disabled'} · {selectedCount} of {module.rights.length} actions</p>
                    <div className="mt-2 grid gap-x-4 gap-y-2 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-3">
                      {module.rights.map((right) => (
                        <label key={right.rightId} className={`flex min-h-9 items-start gap-2 text-sm ${moduleOn ? 'text-ink' : 'text-muted'}`}>
                          <input
                            type="checkbox"
                            checked={selected.has(right.rightId)}
                            disabled={saving || !moduleOn}
                            onChange={(event) => setRight(module.moduleId, right.rightId, event.target.checked)}
                            className="mt-0.5 size-4 accent-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/40"
                          />
                          <span>{right.rightName}</span>
                        </label>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {saveError && <Notice tone="error" className="mt-4">{saveError}</Notice>}
        </div>

        <footer className="flex flex-wrap justify-end gap-3 border-t border-line bg-surface px-4 py-3 sm:px-6">
          <p role="status" className="mr-auto self-center text-meta text-muted">{dirty ? 'Unsaved changes' : ''}</p>
          <button type="button" className="button-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="button-primary" onClick={() => setReviewing(true)} disabled={loading || saving || Boolean(loadError) || !dirty}>
            {saving ? 'Saving…' : 'Save rights'}
          </button>
        </footer>
        </div>
        {reviewing && <ConfirmDialog open title="Save access changes?" tone="primary" confirmLabel="Save rights"
          message={['This updates who can use records and actions in the workspace.',
            granted.length > 0 ? `${granted.length} granted: ${granted.join(', ')}.` : '',
            removed.length > 0 ? `${removed.length} removed: ${removed.join(', ')}.` : '',
          ].filter(Boolean).join('\n\n')}
          onCancel={() => setReviewing(false)}
          onConfirm={() => { setReviewing(false); void saveRights(); }} />}
      </dialog>
  );
}
