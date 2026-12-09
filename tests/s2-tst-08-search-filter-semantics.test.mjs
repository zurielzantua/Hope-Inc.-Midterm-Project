// S2-TST-08: the Customer and Product search filters must match the typed text literally.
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

const { customerSearchFilter } = await import(await load('lib/customer-list.ts'));
const { productSearchFilter } = await import(await load('lib/product-list.ts'));

// Decode one PostgREST `column.ilike."literal"` condition per column.
function conditions(filter) {
  const found = [...filter.matchAll(/(\w+)\.ilike\."((?:[^"\\]|\\.)*)"(?:,|$)/g)];
  assert.equal(found.map((m) => m[0]).join('').replace(/,$/, ''), filter, 'filter must be only quoted ilike conditions');
  return found.map(([, column, literal]) => ({ column, pattern: literal.replace(/\\(["\\])/g, '$1') }));
}

// SQL LIKE (case-insensitive) with backslash as the escape character.
function likeRegExp(pattern) {
  let out = '';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '\\') { i += 1; out += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    else if (ch === '%') out += '[\\s\\S]*';
    else if (ch === '_') out += '[\\s\\S]';
    else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`, 'i');
}

const hostile = ['100%', 'A_B', 'back\\slash', 'say "hi"', 'a,b', 'x).or(y', 'Ñandú', ''];

test('the Customer filter searches Customer No, name, address and terms with one condition each', () => {
  for (const search of hostile) {
    assert.deepEqual(conditions(customerSearchFilter(search)).map((c) => c.column), ['custno', 'custname', 'address', 'payterm']);
  }
});

test('the Product filter searches Product Code, description and unit with one condition each', () => {
  for (const search of hostile) {
    assert.deepEqual(conditions(productSearchFilter(search)).map((c) => c.column), ['prodcode', 'description', 'unit']);
  }
});

test('wildcard characters typed by a user are matched literally', () => {
  for (const build of [customerSearchFilter, productSearchFilter]) {
    const [{ pattern: percent }] = conditions(build('100%'));
    assert.ok(likeRegExp(percent).test('Discount 100% off'));
    assert.ok(!likeRegExp(percent).test('1000 units'), '% must not act as a wildcard');
    const [{ pattern: underscore }] = conditions(build('A_B'));
    assert.ok(likeRegExp(underscore).test('code A_B1'));
    assert.ok(!likeRegExp(underscore).test('code AXB1'), '_ must not act as a wildcard');
  }
});

test('quotes, backslashes, commas and accents survive the round trip', () => {
  for (const search of hostile.filter(Boolean)) {
    const [{ pattern }] = conditions(customerSearchFilter(search));
    assert.ok(likeRegExp(pattern).test(`prefix ${search} suffix`), search);
    assert.ok(likeRegExp(pattern).test(`prefix ${search.toUpperCase()} suffix`), `case-insensitive: ${search}`);
  }
});

test('an empty search matches every row', () => {
  const [{ pattern }] = conditions(productSearchFilter(''));
  assert.equal(pattern, '%%');
  assert.ok(likeRegExp(pattern).test('anything'));
});
