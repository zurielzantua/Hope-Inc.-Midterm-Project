// S3-TST-09: Job History timeline properties: order, status tabs and salary display.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compiled = new Map();
async function load(path) {
  if (compiled.has(path)) return compiled.get(path);
  let source = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');
  for (const [, spec] of source.matchAll(/from '@\/([^']+)'/g)) {
    source = source.replaceAll(`from '@/${spec}'`, `from '${await load(`${spec}.ts`)}'`);
  }
  const output = uri(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText);
  compiled.set(path, output);
  return output;
}

const { sortJobHistoryNewestFirst, jobHistoryStatusCounts, filterJobHistoryByStatus, formatSalary } =
  await import(await load('lib/job-history-view.ts'));

const history = [
  { effectiveDate: '2019-01-01', jobCode: 'Q901', recordStatus: 'active' },
  { effectiveDate: '2021-06-15', jobCode: 'Q903', recordStatus: 'inactive' },
  { effectiveDate: '2021-06-15', jobCode: 'Q902', recordStatus: 'active' },
  { effectiveDate: '2023-03-01', jobCode: 'Q904' },
];

test('the timeline is newest first, ties ordered by job code, without changing the input', () => {
  const before = JSON.stringify(history);
  const sorted = sortJobHistoryNewestFirst(history);
  assert.deepEqual(sorted.map((r) => r.jobCode), ['Q904', 'Q902', 'Q903', 'Q901']);
  assert.equal(JSON.stringify(history), before, 'input array is not mutated');
  assert.deepEqual(sortJobHistoryNewestFirst(sorted), sorted, 'sorting is idempotent');
});

test('the newest active row is the current position', () => {
  const current = sortJobHistoryNewestFirst(filterJobHistoryByStatus(history, 'active'))[0];
  assert.equal(current.jobCode, 'Q904', 'a row without a status is treated as active');
});

test('status tab counts always add up and match the filtered lists', () => {
  const counts = jobHistoryStatusCounts(history);
  assert.deepEqual(counts, { active: 3, inactive: 1, all: 4 });
  assert.equal(filterJobHistoryByStatus(history, 'active').length, counts.active);
  assert.equal(filterJobHistoryByStatus(history, 'inactive').length, counts.inactive);
  assert.equal(filterJobHistoryByStatus(history, 'all').length, counts.all);
  assert.deepEqual(jobHistoryStatusCounts([]), { active: 0, inactive: 0, all: 0 });
});

test('salaries display as dollars without losing digits', () => {
  assert.equal(formatSalary('00048000'), '$48,000.00');
  assert.equal(formatSalary('0.5'), '$0.50');
  assert.equal(formatSalary(' 99999999.99 '), '$99,999,999.99');
  assert.equal(formatSalary(1000), '$1,000.00');
  assert.equal(formatSalary(null), '—');
  assert.equal(formatSalary('n/a'), 'n/a', 'unexpected text is shown as-is, not as $0.00');
});
