import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const {
  salesListHref, formatSalesAmount, salesDateToday, SALES_SEARCH_DEBOUNCE_MS, SALES_SEARCH_MAX_LENGTH,
} = await import(uri(compile(await read('../lib/sales-search.ts'))));

test('Sales search URL keeps q and the manager status in sync and drops empty searches', () => {
  assert.equal(salesListHref(''), '/erp/modules/sales');
  assert.equal(salesListHref('   '), '/erp/modules/sales');
  assert.equal(salesListHref(' Reyes '), '/erp/modules/sales?q=Reyes');
  assert.equal(salesListHref('TR0001', 'inactive'), '/erp/modules/sales?status=inactive&q=TR0001');
  assert.equal(salesListHref('', 'all'), '/erp/modules/sales?status=all');
  assert.equal(salesListHref('A&B Co', undefined), '/erp/modules/sales?q=A%26B+Co');
  assert.ok(SALES_SEARCH_DEBOUNCE_MS >= 150 && SALES_SEARCH_DEBOUNCE_MS <= 500);
  assert.equal(SALES_SEARCH_MAX_LENGTH, 100);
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

test('Sales live search debounces, replaces the URL and never filters in the browser', async () => {
  const box = await read('../app/erp/modules/sales/sales-live-search.tsx');
  assert.match(box, /^'use client';/);
  assert.match(box, /setTimeout\(\(\) => navigate\(next\), SALES_SEARCH_DEBOUNCE_MS\)/);
  assert.match(box, /clearTimeout\(timer\)/);
  assert.match(box, /router\.replace\(salesListHref\(next, status\)/);
  assert.match(box, /onChange=\{\(event\) => setValue\(event\.target\.value\)\}/);
  assert.match(box, /action=\{SALES_SEARCH_PATH\} method="get"/, 'no-JS fallback still submits a GET search');
  assert.doesNotMatch(box, /\.filter\(/, 'rows are filtered server-side only');
  const page = await read('../app/erp/modules/sales/page.tsx');
  assert.match(page, /<SalesLiveSearch initialSearch=\{result\.filters\.search\} status=\{isManager \? result\.filters\.status : undefined\} \/>/);
  assert.doesNotMatch(page, />Search<\/button>/);
  assert.match(page, /loadSalesList\(\{ search: params\.q, status: params\.status \}/);
});

test('Sales list columns follow Fig. 23: Employee, then Status, Stamp and one trailing Actions column', async () => {
  const page = await read('../app/erp/modules/sales/page.tsx');
  const headers = [...page.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(headers, ['Transaction No.', 'Sales Date', 'Customer', 'Employee', 'Total', 'Status', 'Stamp', 'Actions']);
  assert.doesNotMatch(page, /Salesperson<\/th>|Record Status/);
  assert.match(page, /formatSalesAmount\(sale\.totalAmount\)/);
});

test('New Sale shows a read-only, never-submitted Transaction No. and defaults the date to today', async () => {
  const form = await read('../app/erp/modules/sales/sale-header-form.tsx');
  const field = form.slice(form.indexOf('id="sales-transaction-no"'), form.indexOf('/>', form.indexOf('id="sales-transaction-no"')));
  assert.match(field, /readOnly/);
  assert.doesNotMatch(field, /name=/);
  assert.match(field, /value=\{sale\?\.transactionNo \?\? NEW_SALE_TRANSACTION_NO\}/);
  assert.match(form, /defaultValue=\{sale\?\.salesDate \?\? defaultSalesDate\}/);
  assert.match(form, /Employee \(Salesperson\) \*/);
  assert.match(form, /'Update Sale' : 'Save Sale'/);
  const body = form.slice(form.indexOf('const body = {'), form.indexOf('};', form.indexOf('const body = {')));
  assert.doesNotMatch(body, /transNo|transactionNo/, 'the client never sends a transaction number');
  const newPage = await read('../app/erp/modules/sales/new/page.tsx');
  assert.match(newPage, /defaultSalesDate=\{salesDateToday\(\)\}/);
});
