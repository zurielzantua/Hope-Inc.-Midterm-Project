import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source, jsx = false) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: jsx ? ts.JsxEmit.ReactJSX : undefined },
}).outputText;
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const originModule = uri(compile(await read('../lib/auth/request-origin.ts')));
const priceHistoryModule = uri(compile((await read('../lib/price-history.ts')).replace("from '@/lib/auth/request-origin'", `from '${originModule}'`)));
const { priceHistoryStatusView } = await import(priceHistoryModule);
const moneyModule = uri(compile(await read('../lib/money.ts')));
const { formatMoney } = await import(moneyModule);
const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = Symbol.for("react.fragment");');

function findElements(node, predicate, found = []) {
  if (Array.isArray(node)) { for (const child of node) findElements(child, predicate, found); return found; }
  if (!node || typeof node !== 'object') return found;
  if (predicate(node)) found.push(node);
  if (node.props) findElements(node.props.children, predicate, found);
  return found;
}
const text = (node) => (node === null || node === undefined || node === false ? '' : typeof node === 'string' || typeof node === 'number' ? String(node)
  : Array.isArray(node) ? node.map(text).join('') : text(node.props?.children));

const records = [
  { effectiveDate: '2024-01-01', unitPrice: '10.00', status: 'active', stamp: 'ADD a' },
  { effectiveDate: '2024-06-01', unitPrice: '12.50', status: 'inactive', stamp: 'DELETE b' },
  { effectiveDate: '2025-01-01', unitPrice: '1234.5', status: 'active', stamp: 'EDIT c' },
];

test('managers get Active / Inactive / All price tabs with counts; unknown values fall back to All', () => {
  for (const role of ['admin', 'superadmin']) {
    const all = priceHistoryStatusView(records, role, undefined);
    assert.equal(all.status, 'all');
    assert.deepEqual(all.counts, { active: 2, inactive: 1, all: 3 });
    assert.equal(all.records.length, 3);
    assert.deepEqual(priceHistoryStatusView(records, role, 'active').records.map((row) => row.effectiveDate), ['2024-01-01', '2025-01-01']);
    assert.deepEqual(priceHistoryStatusView(records, role, 'inactive').records.map((row) => row.effectiveDate), ['2024-06-01']);
    assert.equal(priceHistoryStatusView(records, role, ['inactive']).status, 'all');
    assert.equal(priceHistoryStatusView(records, role, 'deleted').status, 'all');
  }
});

test('Users get no tabs or counts and never see inactive price rows, whatever the URL says', () => {
  const view = priceHistoryStatusView(records, 'user', 'inactive');
  assert.equal(view.counts, null);
  assert.equal(view.status, 'active');
  assert.ok(view.records.every((row) => row.status !== 'inactive'));
});

test('shared money formatter shows dollars with two decimals and a dash for no value', () => {
  assert.equal(formatMoney('1234.5'), '$1,234.50');
  assert.equal(formatMoney(48000), '$48,000.00');
  assert.equal(formatMoney('0'), '$0.00');
  assert.equal(formatMoney(null), '—');
  assert.equal(formatMoney(undefined), '—');
  assert.equal(formatMoney(''), '—');
  assert.equal(formatMoney('abc'), '—');
});

async function loadPricePage() {
  const ui = ['EmptyState', 'LinkButton', 'Notice', 'PageHeader', 'RowActions', 'RowHeader', 'StatusBadge', 'Table', 'Td', 'Th', 'THead', 'Toolbar', 'rowClass'];
  const source = (await read('../app/erp/modules/product/[prodCode]/price-history/page.tsx'))
    .replace("from '@/app/ui'", `from '${uri(`${ui.map((name) => `export function ${name}() {}`).join('\n')}\nexport const formatDate = (date) => date;`)}'`)
    .replace("from '@phosphor-icons/react/dist/ssr'", `from '${uri('export function Plus() {}')}'`)
    .replace("from 'next/link'", `from '${uri('export default function Link() {}')}'`)
    .replace("from 'next/navigation'", `from '${uri("export const redirect = (p) => { throw new Error('redirect:' + p); }; export const notFound = () => { throw new Error('not-found'); };")}'`)
    .replace("from '@/lib/price-history'", `from '${uri(`export { priceHistoryStatusView } from '${priceHistoryModule}'; export const loadPriceHistoryPage = async () => globalThis.__priceResult;`)}'`)
    .replace("from '@/lib/price-history-server'", `from '${uri("export const priceHistoryDependencies = () => ({}); export const todayInManila = () => '2026-01-01';")}'`)
    .replace("from '@/lib/money'", `from '${moneyModule}'`)
    .replace("from '../../../../erp-shell'", `from '${uri('export const ErpShell = ({ children }) => children;')}'`)
    .replace("from '../../../../status-tabs'", `from '${uri('export const StatusTabs = () => null;')}'`)
    .replace("from '../../price-history/price-status-action'", `from '${uri('export const PriceStatusAction = () => null;')}'`);
  return import(uri(compile(source, true).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));
}

test('Price History page shows status tabs for managers only and formats money with $', async () => {
  const page = await loadPricePage();
  const data = (role) => ({ kind: 'ok', data: {
    access: { role, modules: [], rights: ['delete_price'] }, product: { productCode: 'AD0001', description: 'Widget', unit: 'ea', status: 'active' },
    records, asOfDate: '2026-01-01', currentPrice: '1234.5', currentPriceEffectiveDate: '2025-01-01',
  } });
  globalThis.__priceResult = data('admin');
  const managerTree = await page.default({ params: Promise.resolve({ prodCode: 'AD0001' }), searchParams: Promise.resolve({ status: 'inactive' }) });
  const tabs = findElements(managerTree, (node) => node.type?.name === 'StatusTabs');
  assert.equal(tabs.length, 1);
  assert.equal(tabs[0].props.basePath, '/erp/modules/product/AD0001/price-history');
  assert.equal(tabs[0].props.current, 'inactive');
  assert.deepEqual(tabs[0].props.counts, { active: 2, inactive: 1, all: 3 });
  const rows = findElements(managerTree, (node) => node.type === 'tr').slice(1);
  assert.deepEqual(rows.map((row) => text(row.props.children[0])), ['2024-06-01']);
  assert.match(text(managerTree), /\$1,234\.50/);
  assert.match(text(managerTree), /\$12\.50/);

  globalThis.__priceResult = { ...data('user'), data: { ...data('user').data, records: records.filter((row) => row.status === 'active') } };
  const userTree = await page.default({ params: Promise.resolve({ prodCode: 'AD0001' }), searchParams: Promise.resolve({ status: 'inactive' }) });
  assert.equal(findElements(userTree, (node) => node.type?.name === 'StatusTabs').length, 0);
  assert.equal(findElements(userTree, (node) => node.type === 'tr').length - 1, 2);
});

test('Product list matches Fig. 11: no separate Price History column, Prices first in Actions', async () => {
  const page = await read('../app/erp/modules/product/page.tsx');
  assert.doesNotMatch(page, /Price History<\/Th>/);
  const actions = page.match(/<RowActions>([\s\S]+?)<\/RowActions>/)[1];
  assert.match(actions, />\s*Prices\s*<\/LinkButton>[\s\S]+>\s*Edit\s*<\/LinkButton>/);
  assert.match(page, /<Th>Actions<\/Th>/);
});

test('price row action reads Delete with prototype-style confirmation', async () => {
  const action = await read('../app/erp/modules/product/price-history/price-status-action.tsx');
  assert.match(action, /isDeleted \? 'Restore' : 'Delete'/);
  assert.doesNotMatch(action, /Soft[- ]delete/i);
  assert.match(action, /<ConfirmDialog[\s\S]*message=\{.*Mark this price entry as inactive\?[\s\S]*onConfirm=\{.*changeStatus\(\)/);
});
