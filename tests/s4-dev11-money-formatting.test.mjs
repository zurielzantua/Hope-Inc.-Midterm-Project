// S4-DEV-11: every money display (lists, Job History, reports) formats amounts the same way.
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

const { formatMoney } = await import(await load('lib/money.ts'));
const { formatSalary } = await import(await load('lib/job-history-view.ts'));
const { formatReportMoney, reportCellText } = await import(await load('lib/reports.ts'));

const amounts = ['0.01', '5.5', '1184.72', '2407.71', '48000', '99999999.99'];

test('lists, Job History and reports agree on every stored amount', () => {
  for (const value of amounts) {
    assert.equal(formatSalary(value), formatMoney(value), value);
    assert.equal(formatReportMoney(value), formatMoney(value), value);
  }
});

test('the guide examples render exactly', () => {
  assert.equal(formatMoney('884.5'), '$884.50');
  assert.equal(formatMoney('5923.60'), '$5,923.60');
  assert.equal(formatMoney('10041.28'), '$10,041.28');
});

test('missing amounts render as a dash, never as $0.00', () => {
  for (const value of [null, undefined, '']) {
    assert.equal(formatMoney(value), '—');
    assert.equal(formatSalary(value), '—');
  }
  assert.equal(reportCellText({ key: 'salesTotal', label: 'Total', format: 'money' }, { salesTotal: null }), '—');
  assert.equal(reportCellText({ key: 'salesTotal', label: 'Total', format: 'money' }, { salesTotal: '0' }), '$0.00');
});

test('a negative balance keeps its sign', () => {
  assert.equal(formatMoney('-12.5'), '-$12.50');
  assert.equal(formatReportMoney('-12.5'), '-$12.50');
});
