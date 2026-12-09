// S3-DEV-09: boundary cases for Job History effective dates and salaries.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const originModule = uri(compile(await readFile(new URL('../lib/auth/request-origin.ts', import.meta.url), 'utf8')));
const source = compile((await readFile(new URL('../lib/job-history.ts', import.meta.url), 'utf8'))
  .replace("from '@/lib/auth/request-origin'", `from '${originModule}'`));
const { isValidEffectiveDate, normalizeSalary } = await import(uri(source));

test('effective dates follow the Gregorian century leap-year rule', () => {
  assert.equal(isValidEffectiveDate('2000-02-29'), true);
  assert.equal(isValidEffectiveDate('1900-02-29'), false);
  assert.equal(isValidEffectiveDate('2100-02-29'), false);
  assert.equal(isValidEffectiveDate('2028-02-29'), true);
});

test('effective dates reject impossible days and non-ISO input', () => {
  for (const value of ['2026-04-31', '2026-06-31', '2026-09-31', '2026-11-31', '2026-01-00', '2026-00-10', '0000-01-01']) {
    assert.equal(isValidEffectiveDate(value), false, value);
  }
  for (const value of ['2026-1-01', '01/15/2026', '2026-01-15T00:00:00Z', '', null, undefined, 20260115]) {
    assert.equal(isValidEffectiveDate(value), false, String(value));
  }
  assert.equal(isValidEffectiveDate('2026-12-31'), true);
});

test('salaries are normalized to two decimals without leading zeros', () => {
  assert.equal(normalizeSalary('00045000'), '45000.00');
  assert.equal(normalizeSalary(' 45000.5 '), '45000.50');
  assert.equal(normalizeSalary('0.05'), '0.05');
  assert.equal(normalizeSalary('000'), '0.00');
});

test('salaries outside the database precision are rejected', () => {
  assert.equal(normalizeSalary('100000000'), null, 'nine whole digits');
  assert.equal(normalizeSalary('99999999.999'), null, 'three decimals');
  for (const value of ['1e5', '45,000', '$45000', '45000.', '.50', 'abc', '', 45000, null]) {
    assert.equal(normalizeSalary(value), null, String(value));
  }
});
