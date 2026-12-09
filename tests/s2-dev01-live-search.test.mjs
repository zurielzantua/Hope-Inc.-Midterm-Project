import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { liveSearchHref, liveSearchChanged, LIVE_SEARCH_DELAY_MS, LIVE_SEARCH_MAX_LENGTH } = await import(uri(compile(await readFile(new URL('../lib/live-search.ts', import.meta.url), 'utf8'))));
const component = await readFile(new URL('../app/erp/live-search.tsx', import.meta.url), 'utf8');

test('typing keeps the status tab, drops one-off notices and sets the search', () => {
  assert.equal(liveSearchHref('/erp/modules/customer', 'status=inactive&notice=created', 'Acme'), '/erp/modules/customer?status=inactive&q=Acme');
  assert.equal(liveSearchHref('/erp/modules/customer', 'status=all&q=Ac', 'Acme & Co'), '/erp/modules/customer?status=all&q=Acme+%26+Co');
});

test('an empty or blank search removes the query parameter', () => {
  assert.equal(liveSearchHref('/erp/modules/customer', 'q=Acme', ''), '/erp/modules/customer');
  assert.equal(liveSearchHref('/erp/modules/customer', 'status=active&q=Acme', '   '), '/erp/modules/customer?status=active');
});

test('search text is capped at the server limit', () => {
  const href = liveSearchHref('/p', '', 'x'.repeat(250));
  assert.equal(new URL(href, 'http://h').searchParams.get('q').length, LIVE_SEARCH_MAX_LENGTH);
  assert.equal(LIVE_SEARCH_MAX_LENGTH, 100);
});

test('only a real change of the trimmed search triggers navigation', () => {
  assert.equal(liveSearchChanged('q=Acme', 'Acme '), false);
  assert.equal(liveSearchChanged('q=Acme', 'Acm'), true);
  assert.equal(liveSearchChanged('', ''), false);
  assert.equal(liveSearchChanged('q=Acme', ''), true);
});

test('component filters as you type with a debounce and no Search button', () => {
  assert.ok(LIVE_SEARCH_DELAY_MS >= 150 && LIVE_SEARCH_DELAY_MS <= 500);
  assert.match(component, /^'use client';/);
  assert.match(component, /setTimeout\(\(\) => navigate\(next\), LIVE_SEARCH_DELAY_MS\)/);
  assert.match(component, /router\.replace\(liveSearchHref\(pathname, query, next, param\), \{ scroll: false \}\)/);
  assert.match(component, /aria-label="Clear search"/);
  assert.doesNotMatch(component, /type="submit"/);
  assert.match(component, /method="get"/);
});
