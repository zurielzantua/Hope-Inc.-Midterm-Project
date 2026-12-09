// S2-TST-09: Price History date and unit price boundaries not covered by the S2-DEV-07 suite.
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

const { isValidPriceDate, normalizeUnitPrice } = await import(await load('lib/price-history.ts'));

test('effective dates follow the century leap-year rule and calendar limits', () => {
  assert.equal(isValidPriceDate('2000-02-29'), true);
  assert.equal(isValidPriceDate('1900-02-29'), false);
  assert.equal(isValidPriceDate('9999-12-31'), true);
  for (const value of ['0000-01-01', '2026-04-31', '2026-00-01', '2026-12-00', ' 2026-01-01', '2026-01-01 ', null, 20260101]) {
    assert.equal(isValidPriceDate(value), false, String(value));
  }
});

test('unit prices are trimmed and normalized to two decimals', () => {
  assert.equal(normalizeUnitPrice(' 12.5 '), '12.50');
  assert.equal(normalizeUnitPrice('00000000.01'), '0.01');
  assert.equal(normalizeUnitPrice('7'), '7.00');
  assert.equal(normalizeUnitPrice('1184.72'), '1184.72');
});

test('unit prices that the database or the guide would not accept are rejected', () => {
  for (const value of ['0.00', '000', '.5', '5.', '1,000.00', '$10', '10.5.1', '99999999.999', '123456789', 'NaN', 'Infinity', 10, null, undefined]) {
    assert.equal(normalizeUnitPrice(value), null, String(value));
  }
});
