'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Button, ConfirmDialog, EmptyState, Notice, PageHeader, RowHeader, StatusBadge, Table, Td, Th, THead, rowClass } from '@/app/ui';
import { accountStatusLabel } from '@/lib/auth/user-management';
import { RightsDialog } from './rights-dialog';
import { showsRightsAction } from '@/lib/auth/user-rights';

type ActorRole = 'admin' | 'superadmin';
type UserRow = {
  authUserId: string;
  firstName: string;
  lastName: string;
  email: string;
  roleCode: 'user' | 'admin' | 'superadmin';
  roleName: string;
  accountState: 'pending' | 'approved';
  isBlocked: boolean;
  isDeleted: boolean;
  setupComplete: boolean | null;
  invitationPending: boolean;
};
type Editor = { mode: 'add' } | { mode: 'edit'; user: UserRow } | null;
type StatusFilter = 'all' | 'pending' | 'approved' | 'blocked' | 'deleted';
type AccountAction = 'approve' | 'promote' | 'block';

function statusOf(user: UserRow): Exclude<StatusFilter, 'all'> {
  if (user.isDeleted) return 'deleted';
  if (user.isBlocked) return 'blocked';
  return user.accountState;
}

// Guide Fig. 35: an approved, unblocked account reads "Active" (shared with the server label).
function statusText(user: UserRow) {
  return accountStatusLabel({ is_deleted: user.isDeleted, is_blocked: user.isBlocked, account_state: user.accountState });
}

const statusTone = { pending: 'warning', approved: 'success', blocked: 'danger', deleted: 'neutral' } as const;

function errorMessage(status: number, action: 'create' | 'update' | 'invite' = 'update', code?: string, detail?: string) {
  if (status === 400) return 'Check the entered information and try again.';
  if (status === 404) return 'This account cannot be managed or was not found.';
  if (status === 409 && action === 'create') return 'A user with this email already exists.';
  if (status === 409 && action === 'invite') return 'This account is not eligible for a setup invitation.';
  if (status === 409) return 'The last active Superadmin cannot be disabled.';
  if (status === 429) return 'Too many attempts. Wait a while, then try again.';
  if (status === 401 || status === 403) return detail || 'Your session does not allow this action.';
  if (status === 503 && action === 'invite' && code === 'smtp_required') return 'Configure custom SMTP in Supabase Auth to send setup emails to Yahoo, institutional, and other external addresses.';
  if (status === 503 && action === 'invite') return 'Setup email could not be delivered. Check Supabase Auth email settings and try again.';
  return 'User Management is temporarily unavailable. Please try again.';
}

function requestErrorMessage(reason: unknown) {
  const status = reason instanceof Error && /^\d+$/.test(reason.message) ? Number(reason.message) : 503;
  const detail = reason && typeof reason === 'object' && 'detail' in reason && typeof reason.detail === 'string'
    ? reason.detail
    : undefined;
  return errorMessage(status, 'update', undefined, detail);
}

async function issueSetupInvitation(authUserId: string) {
  const response = await fetch('/api/auth/first-password/invitations', {
    method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
    body: JSON.stringify({ authUserId }),
  });
  if (response.ok) return;
  const result: unknown = await response.json().catch(() => null);
  if (result && typeof result === 'object' && 'code' in result && result.code === 'smtp_required') {
    throw new Error('smtp_required');
  }
  throw new Error(String(response.status));
}

function invitationErrorMessage(reason: unknown) {
  const code = reason instanceof Error && reason.message === 'smtp_required' ? 'smtp_required' : undefined;
  const status = reason instanceof Error && /^\d+$/.test(reason.message) ? Number(reason.message) : 503;
  return errorMessage(status, 'invite', code);
}

export function UserManagementClient({ actorRole, actorUserId }: { actorRole: ActorRole; actorUserId: string }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editor, setEditor] = useState<Editor>(null);
  const editorDialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState<{ action: AccountAction; user: UserRow } | null>(null);
  const [rightsUser, setRightsUser] = useState<UserRow | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');

  const loadUsers = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/user-management', { cache: 'no-store' });
      if (!response.ok) throw new Error(String(response.status));
      const result: unknown = await response.json();
      if (!result || typeof result !== 'object' || !('users' in result) || !Array.isArray(result.users)) throw new Error('invalid response');
      setUsers(result.users as UserRow[]);
    } catch (reason) {
      const status = reason instanceof Error && /^\d+$/.test(reason.message) ? Number(reason.message) : 503;
      setError(errorMessage(status));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);
  useEffect(() => {
    const dialog = editorDialog.current;
    if (!editor || !dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, [editor]);

  const filteredUsers = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return users.filter((user) => {
      const status = statusOf(user);
      const matchesStatus = statusFilter === 'all' || status === statusFilter;
      const matchesRole = roleFilter === 'all' || user.roleCode === roleFilter;
      const fullName = `${user.firstName} ${user.lastName}`.toLocaleLowerCase();
      const matchesSearch = !needle || fullName.includes(needle) || user.email.toLocaleLowerCase().includes(needle);
      return matchesStatus && matchesRole && matchesSearch;
    });
  }, [users, search, statusFilter, roleFilter]);

  function openAdd() {
    setFirstName(''); setLastName(''); setEmail(''); setError(''); setNotice(''); setEditor({ mode: 'add' });
  }

  function openEdit(user: UserRow) {
    setFirstName(user.firstName); setLastName(user.lastName); setEmail(user.email); setError(''); setNotice(''); setEditor({ mode: 'edit', user });
  }

  function openRights(user: UserRow) {
    setError(''); setNotice(''); setRightsUser(user);
  }

  function closeEditor() {
    if (busy) return;
    setEditor(null);
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !editor) return;
    setBusy(true); setError('');
    try {
      const response = editor.mode === 'add'
        ? await fetch('/api/user-management', {
            method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
            body: JSON.stringify({ firstName, lastName, email }),
          })
        : await fetch('/api/user-management/update', {
            method: 'PATCH', headers: { 'content-type': 'application/json' }, cache: 'no-store',
            body: JSON.stringify({ userId: editor.user.authUserId, firstName, lastName }),
          });
      if (!response.ok) throw new Error(String(response.status));
      setEditor(null);
      setNotice(editor.mode === 'add'
        ? 'User added as Pending. A password setup invitation is available after approval.'
        : 'User details updated.');
      await loadUsers(false);
    } catch (reason) {
      const status = reason instanceof Error && /^\d+$/.test(reason.message) ? Number(reason.message) : 503;
      setError(errorMessage(status, editor?.mode === 'add' ? 'create' : 'update'));
    } finally {
      setBusy(false);
    }
  }

  async function patchUser(body: Record<string, unknown>) {
    const response = await fetch('/api/user-management/update', {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, cache: 'no-store',
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const result: unknown = await response.json().catch(() => null);
      const detail = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
        ? result.error
        : undefined;
      throw Object.assign(new Error(String(response.status)), { detail });
    }
  }

  async function sendSetupInvitation(user: UserRow) {
    if (busy || actorRole !== 'superadmin' || user.accountState !== 'approved' || user.isBlocked || user.isDeleted || user.setupComplete !== false) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await issueSetupInvitation(user.authUserId);
      setNotice(user.invitationPending ? 'Setup invitation resent.' : 'Setup invitation sent.');
      await loadUsers(false);
    } catch (reason) {
      setError(invitationErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function approveUser(user: UserRow) {
    if (busy || actorRole !== 'superadmin' || user.roleCode !== 'user' || user.accountState !== 'pending' || user.isBlocked || user.isDeleted) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await patchUser({ userId: user.authUserId, accountState: 'approved' });
      if (user.setupComplete !== false) {
        // Accounts that already have a way to sign in (for example "Continue with Google")
        // have no HOPE password to set, so no setup invitation is sent for them.
        setNotice('User approved. This account already has a way to sign in, so no setup invitation is needed.');
      } else {
        try {
          await issueSetupInvitation(user.authUserId);
          setNotice('User approved and setup invitation sent.');
        } catch (reason) {
          setNotice(`User approved. ${invitationErrorMessage(reason)} Use Send setup invitation to retry after resolving the email delivery issue.`);
        }
      }
      await loadUsers(false);
    } catch (reason) {
      setError(requestErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function promoteUser(user: UserRow) {
    if (busy || actorRole !== 'superadmin' || user.roleCode !== 'user' || user.accountState !== 'approved' || user.isBlocked || user.isDeleted) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await patchUser({ userId: user.authUserId, roleCode: 'admin' });
      setNotice('User designated as Admin.');
      await loadUsers(false);
    } catch (reason) {
      setError(requestErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function setBlocked(user: UserRow) {
    if (busy || user.isDeleted || (actorRole === 'superadmin' && user.roleCode === 'superadmin' && user.authUserId === actorUserId)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await patchUser({ userId: user.authUserId, isBlocked: !user.isBlocked });
      setNotice(user.isBlocked ? 'User unblocked.' : 'User blocked.');
      await loadUsers(false);
    } catch (reason) {
      setError(requestErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = users.filter((user) => statusOf(user) === 'pending').length;
  const confirmationCopy = confirmation && {
    approve: { label: 'Approve', message: 'This approves the account and attempts to send a password setup invitation.' },
    promote: { label: 'Make Admin', message: 'This grants the account Admin access across modules.' },
    block: confirmation.user.isBlocked
      ? { label: 'Unblock', message: 'This removes the sign-in block. Existing approval and setup requirements still apply.' }
      : { label: 'Block', message: 'This prevents the account from accessing the workspace.' },
  }[confirmation.action];

  return (
    <div className="space-y-4">
      <PageHeader title="User Management"
        description={actorRole === 'admin' ? 'Manage User accounts. Admin accounts are view-only.' : 'Manage accounts, approvals and access rights.'}
        actions={<Button onClick={openAdd} disabled={busy}>Add User</Button>} />
      {error && !editor && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}

      <div className="grid gap-3 rounded-panel border border-line bg-surface p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="sr-only" htmlFor="user-search">Search by name or email</label>
        <input id="user-search" className="form-input" type="search" placeholder="Search by name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
        <label className="flex items-center gap-2 text-sm text-muted">
          <span>Status:</span>
          <select className="form-input min-h-10 w-auto py-2" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>
            <option value="all">All</option><option value="pending">Pending ({pendingCount})</option><option value="approved">Active</option><option value="blocked">Blocked</option><option value="deleted">Deleted</option>
          </select>
        </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            <span>Role:</span>
            <select className="form-input min-h-10 w-auto py-2" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option value="all">All</option><option value="user">User</option><option value="admin">Admin</option>{actorRole === 'superadmin' && <option value="superadmin">Superadmin</option>}
            </select>
          </label>
      </div>

      {loading ? <Notice>Loading users…</Notice> : filteredUsers.length === 0 ? (
        error ? null : <EmptyState kind="no-results" title="No users match these filters"
          action={<Button variant="secondary" onClick={() => { setSearch(''); setStatusFilter('all'); setRoleFilter('all'); }}>Clear filters</Button>} />
      ) : (
        <Table label="User accounts">
          <THead><tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Status</Th><Th>Actions</Th></tr></THead>
          <tbody>
            {filteredUsers.map((user) => {
              const status = statusOf(user);
              const canManage = !user.isDeleted && (actorRole === 'superadmin' || user.roleCode === 'user');
              const canApprove = actorRole === 'superadmin' && user.roleCode === 'user' && user.accountState === 'pending' && !user.isBlocked && !user.isDeleted;
              const canPromote = actorRole === 'superadmin' && user.roleCode === 'user' && user.accountState === 'approved' && !user.isBlocked && !user.isDeleted;
              const canInvite = actorRole === 'superadmin' && user.accountState === 'approved' && user.setupComplete === false && !user.isBlocked && !user.isDeleted;
              const isSelfSuperadmin = actorRole === 'superadmin' && user.roleCode === 'superadmin' && user.authUserId === actorUserId;
              return (
                <tr key={user.authUserId} className={rowClass(user.isDeleted)}>
                  <RowHeader>{user.firstName} {user.lastName}</RowHeader>
                  <Td className="break-all">{user.email}</Td>
                  <Td>{user.roleName}</Td>
                  <Td><StatusBadge status={statusText(user)} tone={statusTone[status]} /></Td>
                  <td className="px-4 py-3">
                    {canManage ? <div className="flex flex-wrap items-center gap-3">
                      <Button variant="link" disabled={busy} onClick={() => openEdit(user)}>Edit</Button>
                      {showsRightsAction(user) && <Button variant="link" disabled={busy} onClick={() => openRights(user)}>Rights</Button>}
                      {!isSelfSuperadmin && <Button variant="link" disabled={busy} onClick={() => setConfirmation({ action: 'block', user })}>{user.isBlocked ? 'Unblock' : 'Block'}</Button>}
                      {canApprove && <Button variant="link" disabled={busy} onClick={() => setConfirmation({ action: 'approve', user })}>Approve</Button>}
                      {canPromote && <Button variant="link" disabled={busy} onClick={() => setConfirmation({ action: 'promote', user })}>Make Admin</Button>}
                      {canInvite && <Button variant="link" disabled={busy} onClick={() => void sendSetupInvitation(user)}>{user.invitationPending ? 'Resend setup invitation' : 'Send setup invitation'}</Button>}
                    </div> : <span className="text-muted">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      {editor && (
          <dialog ref={editorDialog} aria-labelledby="user-editor-title"
            onCancel={(event) => { event.preventDefault(); closeEditor(); }}
            className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-panel border border-line bg-surface p-5 text-ink shadow-overlay backdrop:bg-nav/50 sm:p-6">
            <h2 id="user-editor-title" className="text-section">{editor.mode === 'add' ? 'Add User' : 'Edit User'}</h2>
            <form className="mt-5 space-y-4" onSubmit={saveUser} aria-busy={busy}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="field-label" htmlFor="managed-first-name">First name</label><input className="form-input" id="managed-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} maxLength={100} required disabled={busy} autoComplete="given-name" /></div>
                <div><label className="field-label" htmlFor="managed-last-name">Last name</label><input className="form-input" id="managed-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} maxLength={100} required disabled={busy} autoComplete="family-name" /></div>
              </div>
              <div>
                <label className="field-label" htmlFor="managed-email">Email address</label>
                <input className="form-input" id="managed-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required disabled={busy || editor.mode === 'edit'} readOnly={editor.mode === 'edit'} autoComplete="email" />
                {editor.mode === 'add' && <p className="mt-1 text-xs text-muted">The account will start as User and Pending.</p>}
              </div>
              {error && <p role="alert" className="rounded-md border border-error/30 bg-error/10 px-3 py-2 text-sm text-ink">{error}</p>}
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button type="button" className="button-secondary" onClick={closeEditor} disabled={busy}>Cancel</button>
                <button type="submit" className="button-primary" disabled={busy}>{busy ? 'Saving…' : editor.mode === 'add' ? 'Add User' : 'Save changes'}</button>
              </div>
            </form>
          </dialog>
      )}

      {confirmation && confirmationCopy && <ConfirmDialog open title={`${confirmationCopy.label}: ${confirmation.user.firstName} ${confirmation.user.lastName}?`}
        message={confirmationCopy.message} confirmLabel={confirmationCopy.label}
        tone={confirmation.action === 'block' && !confirmation.user.isBlocked ? 'danger' : 'primary'}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          setConfirmation(null);
          const { action, user } = confirmation;
          if (action === 'approve') void approveUser(user);
          if (action === 'promote') void promoteUser(user);
          if (action === 'block') void setBlocked(user);
        }} />}
      {rightsUser && (
        <RightsDialog
          user={rightsUser}
          onClose={() => setRightsUser(null)}
          onSaved={() => {
            setRightsUser(null);
            setNotice(`Rights saved for ${rightsUser.firstName} ${rightsUser.lastName}.`);
            void loadUsers(false);
          }}
        />
      )}
    </div>
  );
}
