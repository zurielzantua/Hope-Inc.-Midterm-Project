import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const { formatSalesAmount, salesDateToday } = await import(uri(compile(await read('../lib/sales-format.ts'))));
const {
  listSearchHref, LIST_SEARCH_DELAY_MS, LIST_SEARCH_MAX_LENGTH,
} = await import(uri(compile(await read('../lib/list-search.ts'))));

test('Sales search URL keeps q and the manager status in sync and drops empty searches', () => {
  const path = '/erp/modules/sales';
  assert.equal(listSearchHref(path, '', 'q', ''), '/erp/modules/sales');
  assert.equal(listSearchHref(path, '?q=old', 'q', '   '), '/erp/modules/sales');
  assert.equal(listSearchHref(path, '', 'q', ' Reyes '), '/erp/modules/sales?q=Reyes');
  assert.equal(listSearchHref(path, '?status=inactive', 'q', 'TR0001'), '/erp/modules/sales?status=inactive&q=TR0001');
  assert.equal(listSearchHref(path, '?status=all&q=TR0001', 'q', ''), '/erp/modules/sales?status=all');
  assert.equal(listSearchHref(path, '?notice=created', 'q', 'A&B Co'), '/erp/modules/sales?q=A%26B+Co');
  assert.ok(LIST_SEARCH_DELAY_MS >= 150 && LIST_SEARCH_DELAY_MS <= 500);
  assert.equal(LIST_SEARCH_MAX_LENGTH, 100);
});

test('Sales totals use the prototype money format', () => {
  assert.equal(formatSalesAmount('234.5'), '$234.50');
  assert.equal(formatSalesAmount('0.00'), '$0.00');
  assert.equal(formatSalesAmount('689093.47'), '$689,093.47');
  assert.equal(formatSalesAmount(null), null);
  assert.equal(formatSalesAmount('not-a-number'), null);
});

test('New Sale default date is today in Manila', () => {
  assert.equal(salesDateToday(new Date('2026-12-08T16:30:00Z')), '2026-12-09');
  assert.equal(salesDateToday(new Date('2026-12-08T15:59:00Z')), '2026-12-08');
  assert.match(salesDateToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test('Sales list uses the shared ListSearch box: debounced, URL-driven, never filters in the browser', async () => {
  const box = await read('../app/erp/list-search.tsx');
  assert.match(box, /^'use client';/);
  assert.match(box, /setTimeout\(\(\) => navigate\(next\), LIST_SEARCH_DELAY_MS\)/);
  assert.match(box, /router\.replace\(href, \{ scroll: false \}\)/);
  assert.match(box, /method="get"/, 'no-JS fallback still submits a GET search');
  assert.doesNotMatch(box, /\.filter\(/, 'rows are filtered server-side only');
  const page = await read('../app/erp/modules/sales/page.tsx');
  assert.match(page, /<ListSearch param="q" id="sales-search"/);
  assert.match(page, /defaultValue=\{result\.filters\.search\}/);
  assert.doesNotMatch(page, /SalesLiveSearch|sales-search'/);
  await assert.rejects(read('../app/erp/modules/sales/sales-live-search.tsx'), { code: 'ENOENT' });
  await assert.rejects(read('../lib/sales-search.ts'), { code: 'ENOENT' });
  assert.doesNotMatch(page, />Search<\/button>/);
  assert.match(page, /loadSalesList\(\{ search: params\.q, status: params\.status \}/);
});

test('Sales list columns follow Fig. 23: Employee, then Status, Stamp and one trailing Actions column', async () => {
  const page = await read('../app/erp/modules/sales/page.tsx');
  const headers = [...page.matchAll(/<Th(?: numeric)?>([^<]+)<\/Th>/g)].map((m) => m[1]);
  assert.deepEqual(headers, ['Transaction No.', 'Sales Date', 'Customer', 'Employee', 'Total', 'Status', 'Stamp', 'Actions']);
  assert.doesNotMatch(page, /Salesperson<\/Th>|Record Status/);
  assert.match(page, /formatSalesAmount\(sale\.totalAmount\)/);
});

test('New Sale shows a read-only, never-submitted Transaction No. and defaults the date to today', async () => {
  const form = await read('../app/erp/modules/sales/sale-header-form.tsx');
  const field = form.slice(form.indexOf('id="sales-transaction-no"'), form.indexOf('/>', form.indexOf('id="sales-transaction-no"')));
  assert.match(field, /readOnly/);
  assert.doesNotMatch(field, /name=/);
  assert.match(field, /value=\{sale\?\.transactionNo \?\? NEW_SALE_TRANSACTION_NO\}/);
  assert.match(form, /useState\(sale\?\.salesDate \?\? defaultSalesDate\)/);
  assert.match(form, /label="Employee \(Salesperson\)" required/);
  assert.match(form, /'Update Sale' : 'Save Sale'/);
  const body = form.slice(form.indexOf('const body = {'), form.indexOf('};', form.indexOf('const body = {')));
  assert.doesNotMatch(body, /transNo|transactionNo/, 'the client never sends a transaction number');
  const newPage = await read('../app/erp/modules/sales/new/page.tsx');
  assert.match(newPage, /defaultSalesDate=\{salesDateToday\(\)\}/);
});
