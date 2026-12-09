// S4-TST-08: Sale Detail quantities and payment amounts match the database precision (numeric(10,2)).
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

const { normalizeSaleQuantity } = await import(await load('lib/sales-details.ts'));
const { normalizePaymentAmount } = await import(await load('lib/payments.ts'));

for (const [name, normalize] of [['quantity', normalizeSaleQuantity], ['payment amount', normalizePaymentAmount]]) {
  test(`the largest and smallest ${name} are accepted`, () => {
    assert.equal(normalize('99999999.99'), '99999999.99');
    assert.equal(normalize('0.01'), '0.01');
    assert.equal(normalize('00000000.01'), '0.01');
    assert.equal(normalize(' 5 '), '5.00');
  });

  test(`zero, negative, oversized and formatted ${name}s are rejected`, () => {
    for (const value of ['0', '0.0', '00.00', '-1', '100000000', '1.001', '1,000', '$5', '5 pcs', '.5', '5.', '1e3', '', '   ', 5, null]) {
      assert.equal(normalize(value), null, `${name}: ${JSON.stringify(value)}`);
    }
  });
}
