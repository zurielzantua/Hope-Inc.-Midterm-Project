// S3-TST-08: the Employee search must match employee numbers and names literally.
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

const { employeeSearchFilter } = await import(await load('lib/employee-list.ts'));

function conditions(filter) {
  return [...filter.matchAll(/(\w+)\.ilike\."((?:[^"\\]|\\.)*)"/g)]
    .map(([, column, literal]) => ({ column, pattern: literal.replace(/\\(["\\])/g, '$1') }));
}
function matches(pattern, text) {
  let out = '';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '\\') { i += 1; out += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    else if (ch === '%') out += '[\\s\\S]*';
    else if (ch === '_') out += '[\\s\\S]';
    else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`, 'i').test(text);
}

test('searches Emp No, first name and last name, and nothing else', () => {
  assert.deepEqual(conditions(employeeSearchFilter('Q9001')).map((c) => c.column), ['empno', 'firstname', 'lastname']);
});

test('salary-like and wildcard input cannot widen the search', () => {
  const filter = employeeSearchFilter('_%');
  assert.ok(!/salary|birthdate/.test(filter), 'never searches personal or salary columns');
  const [{ pattern }] = conditions(filter);
  assert.ok(matches(pattern, 'x_%y'));
  assert.ok(!matches(pattern, 'Demo One'), 'wildcards are literal');
});

test('names with apostrophes, hyphens, spaces and accents match literally', () => {
  for (const name of ["O'Brien", 'Dela Cruz-Reyes', 'Peña', 'a "quoted" name', 'back\\slash']) {
    const lastName = conditions(employeeSearchFilter(name)).find((c) => c.column === 'lastname');
    assert.ok(matches(lastName.pattern, `${name}`), name);
    assert.ok(matches(lastName.pattern, `${name.toLowerCase()}`), `case-insensitive: ${name}`);
  }
});
