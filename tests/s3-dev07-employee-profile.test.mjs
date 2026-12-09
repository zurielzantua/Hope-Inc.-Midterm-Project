import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('Employee list links to the profile without revealing extra fields in the list', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /\/profile/);
  assert.match(page, /canAddHistoryWithoutViewing/);
  assert.match(page, /canViewJobHistory && <Link href=\{`\/erp\/modules\/human-resources\/employees\/\$\{encodeURIComponent\(employee\.employeeNo\)\}\/history`\}/);
});

test('Profile separates employment from record status and gates birth date by manager role', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/profile/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /employee\.separationDate \? 'Separated' : 'Employed'/);
  assert.match(page, /const isActiveRecord = employee\.recordStatus !== 'inactive'/);
  assert.match(page, /isManager && .*<RecordStatusBadge inactive=\{!isActiveRecord\}/);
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

test('Employee row offers History (guide §3.5) for View Job History and keeps the profile reachable', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /\{canViewJobHistory && <Link href=\{`[^`]+\/history`\}[\s\S]*?>History<\/Link>\}/);
  assert.doesNotMatch(page, />Profile<\/Link>/);
  // Every role can still open the profile from the Employee No. cell.
  assert.match(page, /<th scope="row"[^>]*>\s*<Link href=\{`\/erp\/modules\/human-resources\/employees\/\$\{encodeURIComponent\(employee\.employeeNo\)\}\/profile`\}/);
  const history = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/history/page.tsx', import.meta.url), 'utf8');
  assert.match(history, /\/profile`\}[\s\S]*?View employee profile/);
});

test('Job History timeline lists newest first with manager status tabs and money salary', async () => {
  const timeline = await readFile(new URL('../app/erp/modules/human-resources/employee-history-timeline.tsx', import.meta.url), 'utf8');
  assert.match(timeline, /filterJobHistoryByStatus\(sortJobHistoryNewestFirst\(loadedRecords\), isManager \? status : 'all'\)/);
  assert.match(timeline, /\{isManager && \(\s*<RecordStatusTabs basePath=\{basePath\} current=\{status\} counts=\{counts\}/);
  assert.match(timeline, /\{formatSalary\(record\.salary\)\}/);
  assert.match(timeline, /isManager && <th scope="col" className="px-4 py-3">Status<\/th>/);
  for (const path of ['history/page.tsx', 'profile/page.tsx']) {
    const page = await readFile(new URL(`../app/erp/modules/human-resources/employees/[empNo]/${path}`, import.meta.url), 'utf8');
    assert.match(page, /status=\{parseJobHistoryStatus\(query\.status\)\}/);
    assert.match(page, new RegExp(`basePath=\\{\`/erp/modules/human-resources/employees/\\$\\{encodeURIComponent\\(employee\\.employeeNo\\)\\}/${path.split('/')[0]}\`\\}`));
  }
});

test('Deleted employee profile hides Edit Employee and offers Restore to managers only', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/profile/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /const canEditEmployee = access\.rights\.includes\('edit_employee'\) && isActiveRecord;/);
  assert.match(page, /const canRestoreEmployee = isManager && !isActiveRecord;/);
  assert.match(page, /\{canEditEmployee && <Link [^>]*\/edit`\}[^>]*>Edit Employee<\/Link>\}/);
  assert.match(page, /\{canRestoreEmployee && <EmployeeStatusAction employeeNo=\{employee\.employeeNo\} isDeleted canDelete=\{false\} canRestore \/>\}/);
});
