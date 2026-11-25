import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('Employee list links to the profile without revealing extra fields in the list', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /\/profile/);
  assert.match(page, /canAddHistoryWithoutViewing/);
  assert.match(page, /canViewJobHistory && <th/);
});

test('Profile separates employment from record status and gates birth date by manager role', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/profile/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /employee\.separationDate \? 'Separated' : 'Employed'/);
  assert.match(page, /employee\.recordStatus === 'inactive' \? 'Inactive' : 'Active'/);
  assert.match(page, /isManager && .*Birth Date/s);
  assert.match(page, /getEmployeeForEdit\(empNo\.toUpperCase\(\), access\.role\)/);
});

test('Profile embeds the timeline only after View Job History authorization', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/profile/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /const canViewHistory = access\.rights\.includes\('view_job_history'\)/);
  assert.match(page, /if \(canViewHistory\) history = await loadJobHistoryPage/);
  assert.match(page, /<EmployeeHistoryTimeline/);
  assert.match(page, /View Job History must be assigned to see current or historical positions and salary/);
});
