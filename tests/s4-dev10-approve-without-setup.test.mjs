// S4-DEV-10: approving an account that already completed sign-in setup (for example a
// "Continue with Google" registration) must not send a first-password setup invitation.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const client = await readFile(new URL('../app/erp/users/user-management-client.tsx', import.meta.url), 'utf8');
const approve = client.slice(client.indexOf('async function approveUser'), client.indexOf('async function', client.indexOf('async function approveUser') + 10));

test('approval sends a setup invitation only when setup is still required', () => {
  const guard = approve.indexOf('if (user.setupComplete !== false)');
  const invite = approve.indexOf('await issueSetupInvitation(user.authUserId)');
  assert.ok(guard > 0, 'approveUser checks setupComplete');
  assert.ok(invite > guard, 'the invitation is sent only in the setup-required branch');
  assert.ok(approve.indexOf("await patchUser({ userId: user.authUserId, accountState: 'approved' })") < guard, 'approval is saved first');
});

test('the approval notice no longer suggests retrying an invitation that is not needed', () => {
  const skipped = approve.slice(approve.indexOf('if (user.setupComplete !== false)'), approve.indexOf('} else {'));
  assert.match(skipped, /no setup invitation is needed/);
  assert.doesNotMatch(skipped, /Send setup invitation to retry/);
});

test('the Send setup invitation button keeps the same eligibility rule', () => {
  assert.match(client, /const canInvite = actorRole === 'superadmin' && user\.accountState === 'approved' && user\.setupComplete === false/);
});
