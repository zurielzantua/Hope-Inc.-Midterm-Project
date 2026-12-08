import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const {
  filterJobHistoryByStatus,
  formatSalary,
  jobHistoryStatusCounts,
  parseJobHistoryStatus,
  sortJobHistoryNewestFirst,
} = await import(uri(compile(await readFile(new URL('../lib/job-history-view.ts', import.meta.url), 'utf8'))));

const rows = [
  { effectiveDate: '2020-01-01', jobCode: 'CLK', recordStatus: 'active' },
  { effectiveDate: '2024-06-01', jobCode: 'MGR', recordStatus: 'inactive' },
  { effectiveDate: '2022-03-15', jobCode: 'SUP', recordStatus: 'active' },
  { effectiveDate: '2022-03-15', jobCode: 'ANL', recordStatus: 'active' },
];

test('Job History is listed newest effective date first without mutating the input', () => {
  const sorted = sortJobHistoryNewestFirst(rows);
  assert.deepEqual(sorted.map((row) => `${row.effectiveDate} ${row.jobCode}`),
    ['2024-06-01 MGR', '2022-03-15 ANL', '2022-03-15 SUP', '2020-01-01 CLK']);
  assert.equal(rows[0].jobCode, 'CLK');
});

test('Job History status tabs count and filter Active / Inactive / All', () => {
  assert.deepEqual(jobHistoryStatusCounts(rows), { active: 3, inactive: 1, all: 4 });
  assert.deepEqual(filterJobHistoryByStatus(rows, 'inactive').map(({ jobCode }) => jobCode), ['MGR']);
  assert.equal(filterJobHistoryByStatus(rows, 'active').length, 3);
  assert.equal(filterJobHistoryByStatus(rows, 'all').length, 4);
  // User rows carry no recordStatus: they are active rows from jobhistory_active.
  assert.deepEqual(jobHistoryStatusCounts([{}, {}]), { active: 2, inactive: 0, all: 2 });
  for (const value of ['active', 'inactive', 'all']) assert.equal(parseJobHistoryStatus(value), value);
  for (const value of [undefined, '', 'deleted', ['active']]) assert.equal(parseJobHistoryStatus(value), 'all');
});

test('Salary is shown as money with $, thousands separators and two decimals', () => {
  assert.equal(formatSalary('48000.00'), '$48,000.00');
  assert.equal(formatSalary('48000'), '$48,000.00');
  assert.equal(formatSalary('1234567.5'), '$1,234,567.50');
  assert.equal(formatSalary('950.25'), '$950.25');
  assert.equal(formatSalary('0'), '$0.00');
  assert.equal(formatSalary(null), '—');
  assert.equal(formatSalary(undefined), '—');
});

test('Job History page sorts newest first, offers manager status tabs and formats salary', async () => {
  const page = await readFile(new URL('../app/erp/modules/human-resources/employees/[empNo]/history/page.tsx', import.meta.url), 'utf8');
  // S3-DEV-07 moves the table into a shared timeline component; check whichever renders the rows.
  const table = page.includes('<EmployeeHistoryTimeline')
    ? await readFile(new URL('../app/erp/modules/human-resources/employee-history-timeline.tsx', import.meta.url), 'utf8')
    : page;
  assert.match(page, /parseJobHistoryStatus\(query\.status\)/);
  assert.match(table, /sortJobHistoryNewestFirst\(loadedRecords\)/);
  assert.match(table, /\{isManager && \(\s*<RecordStatusTabs basePath=\{\w+\} current=\{status\} counts=\{counts\}/);
  assert.match(table, /\{formatSalary\(record\.salary\)\}/);
  assert.doesNotMatch(table, /record\.salary \?\? /);
  assert.match(table, /isManager && <th scope="col" className="px-4 py-3">Status<\/th>/);
});

test('Job History row action says Delete (guide Fig. 9 callout 6), not Soft delete', async () => {
  const action = await readFile(new URL('../app/erp/modules/human-resources/employee-history-status-action.tsx', import.meta.url), 'utf8');
  assert.match(action, /isDeleted \? 'Restore' : 'Delete'/);
  assert.doesNotMatch(action, /Soft delete'/);
});

test('Job History form follows the prototype order: Employee No., Effective Date, Salary, Job, Department', async () => {
  const form = await readFile(new URL('../app/erp/modules/human-resources/employee-history-form.tsx', import.meta.url), 'utf8');
  const order = ['history-employee-no', 'history-effective-date', 'history-salary', 'history-job', 'history-department']
    .map((id) => form.indexOf(`htmlFor="${id}"`));
  assert.ok(order.every((index) => index >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.match(form, /id="history-employee-no" type="text" value=\{employee\.employeeNo\} readOnly/);
  assert.doesNotMatch(form, /name="employeeNo"/);
});
