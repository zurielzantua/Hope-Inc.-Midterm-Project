// S4-DEV-12: Top report filters (From, To, Top N) are validated before any query runs.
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

const { loadReportPage, REPORT_ALL_DATES } = await import(await load('lib/reports.ts'));

function deps() {
  const calls = [];
  const top = (name) => async (filters) => { calls.push({ name, filters }); return []; };
  return {
    calls,
    getActor: async () => ({ role: 'admin', unavailable: false, rights: ['top_customers', 'top_products', 'top_sales'],
      modules: [{ code: 'reports', name: 'Reports', href: '/erp/modules/reports' }] }),
    listProducts: async () => [], listEmployees: async () => [], listHistoryEmployees: async () => [],
    getEmployeeHistory: async () => null,
    listTopCustomers: top('customers'), listTopProducts: top('products'), listTopSales: top('sales'),
  };
}

test('blank filters run the report over all dates with Top 10', async () => {
  const d = deps();
  const result = await loadReportPage('top-sales', {}, d);
  assert.equal(result.kind, 'ok');
  assert.deepEqual(d.calls, [{ name: 'sales', filters: { from: REPORT_ALL_DATES.from, to: REPORT_ALL_DATES.to, topN: 10 } }]);
});

test('one-sided ranges keep the open end unbounded and trim spaces', async () => {
  const d = deps();
  await loadReportPage('top-customers', { from: ' 2011-02-01 ', to: '', topN: ' 5 ' }, d);
  assert.deepEqual(d.calls[0].filters, { from: '2011-02-01', to: REPORT_ALL_DATES.to, topN: 5 });
});

test('Top N accepts 1 to 100 only', async () => {
  for (const topN of ['1', '100']) assert.equal((await loadReportPage('top-products', { topN }, deps())).kind, 'ok', topN);
  for (const topN of ['0', '101', '-1', '2.5', 'ten', '1e2', '0100']) {
    const d = deps();
    const result = await loadReportPage('top-products', { topN }, d);
    assert.equal(result.kind, 'invalid', topN);
    assert.equal(d.calls.length, 0, `no query for Top N ${topN}`);
  }
});

test('reversed or impossible dates are refused before querying', async () => {
  for (const params of [{ from: '2026-12-31', to: '2026-01-01' }, { from: '2023-02-29' }, { to: '2026-13-01' }, { from: '12/01/2026' }]) {
    const d = deps();
    const result = await loadReportPage('top-sales', params, d);
    assert.equal(result.kind, 'invalid', JSON.stringify(params));
    assert.equal(result.message, 'Choose a valid From/To date range.');
    assert.equal(d.calls.length, 0);
  }
  assert.equal((await loadReportPage('top-sales', { from: '2026-06-01', to: '2026-06-01' }, deps())).kind, 'ok', 'single-day range');
});

test('repeated query parameters are refused instead of picking one', async () => {
  const d = deps();
  const result = await loadReportPage('top-sales', { from: ['2026-01-01', '2026-02-01'] }, d);
  assert.equal(result.kind, 'invalid');
  assert.equal(d.calls.length, 0);
});
