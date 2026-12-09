// S4-TST-09: business-rule edges for salespeople, payment dates, overpayment and report status.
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

const { isEmployedOn } = await import(await load('lib/sales.ts'));
const { isPaymentBeforeSale, isOverpaid } = await import(await load('lib/payments.ts'));
const { employmentStatus, reportQuantity } = await import(await load('lib/reports.ts'));

test('a salesperson is employed from the hire date through the separation date, inclusive', () => {
  const employee = { hireDate: '2020-03-01', separationDate: '2020-03-01' };
  assert.equal(isEmployedOn(employee, '2020-03-01'), true, 'hired and separated on the Sales Date');
  assert.equal(isEmployedOn({ hireDate: '2024-02-29', separationDate: null }, '2024-02-29'), true, 'leap-day hire');
  assert.equal(isEmployedOn({ hireDate: '2020-03-01', separationDate: null }, '2023-02-29'), false, 'invalid Sales Date');
});

test('a payment on the Sales Date is allowed; one day earlier is not', () => {
  assert.equal(isPaymentBeforeSale('2011-02-01', '2011-02-01'), false);
  assert.equal(isPaymentBeforeSale('2011-01-31', '2011-02-01'), true);
  assert.equal(isPaymentBeforeSale(null, '2011-02-01'), false, 'missing date is validated elsewhere');
});

test('only a negative balance is overpaid; an unknown balance is not flagged', () => {
  assert.equal(isOverpaid('-0.01'), true);
  assert.equal(isOverpaid('0.00'), false);
  assert.equal(isOverpaid('2307.71'), false);
  assert.equal(isOverpaid(null), false);
  assert.equal(isOverpaid('not-a-number'), false);
});

test('All Employees status depends only on the separation date', () => {
  assert.equal(employmentStatus('2021-06-30'), 'Separated');
  for (const value of [null, undefined, '']) assert.equal(employmentStatus(value), 'Active');
});

test('Top Products quantities drop trailing zeros without changing the value', () => {
  assert.equal(reportQuantity('444.00'), '444');
  assert.equal(reportQuantity('1.50'), '1.5');
  assert.equal(reportQuantity('1.25'), '1.25');
  assert.equal(reportQuantity('10'), '10');
  assert.equal(reportQuantity(null), null);
});
