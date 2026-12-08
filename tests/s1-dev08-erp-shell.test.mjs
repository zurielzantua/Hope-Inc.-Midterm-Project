import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx;');
const modulesUrl = uri(compile(await readFile(new URL('../lib/auth/erp-modules.ts', import.meta.url), 'utf8')));
const modulesApi = await import(modulesUrl);
const shellSource = (await readFile(new URL('../app/erp/erp-shell.tsx', import.meta.url), 'utf8'))
  .replace("from 'next/link'", `from '${uri('export default function Link() {}')}'`)
  .replace("from '@/lib/auth/erp-modules'", `from '${modulesUrl}'`)
  .replace("from '@/lib/auth/signed-in-user-server'", `from '${uri('export const loadSignedInUser = async () => globalThis.__shellUser;')}'`)
  .replace("from './logout-button'", `from '${uri('export const LogoutButton = () => null;')}'`)
  .replace("from '@phosphor-icons/react/dist/ssr'", `from '${uri(['Briefcase', 'Buildings', 'ChartBar', 'ClockCounterClockwise', 'GearSix', 'IdentificationBadge', 'Package', 'Receipt', 'SquaresFour', 'User', 'UserGear', 'Users'].map((name) => `export function ${name}() {}`).join('\n'))}'`)
  .replace("from './shell-frame'", `from '${uri("export const SIDEBAR_ID = 'erp-sidebar'; export const CONTENT_ID = 'erp-content'; export function ShellFrame() {} export function MenuButton() {} export function DrawerCloseButton() {} export function SidebarLink() {}")}'`);
const { ErpShell } = await import(uri(compile(shellSource).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));

function walk(node, visit) {
  if (Array.isArray(node)) { for (const child of node) walk(child, visit); return; }
  if (!node || typeof node !== 'object') return;
  visit(node);
  if (node.props) walk(node.props.children, visit);
}
function text(node) {
  if (node === null || node === undefined || node === false) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(text).join('');
  return text(node.props?.children);
}
async function navigation(role, modules, user = null) {
  globalThis.__shellUser = user;
  const tree = await ErpShell({ role, modules, currentPath: '/erp', children: null });
  const nav = [];
  walk(tree, (node) => { if (node.props?.['aria-label'] === 'ERP navigation') walk(node.props.children, (item) => {
    if (item.type?.name === 'SidebarLink') nav.push(text(item));
    else if (item.type === 'p') nav.push(`# ${text(item)}`);
  }); });
  return { tree, nav };
}

test('Superadmin sidebar groups Workspace (Overview, modules, HR sections) and Administration', async () => {
  const { nav } = await navigation('superadmin', modulesApi.ERP_MODULES);
  assert.deepEqual(nav, ['# Workspace', 'Overview', 'Customers', 'Products', 'Human Resources', 'Employees', 'Jobs', 'Departments', 'Sales', 'Reports', '# Administration', 'User Management', 'Audit Log', 'System Settings']);
});

test('Admin sees User Management under Administration but not System Settings', async () => {
  const { nav } = await navigation('admin', modulesApi.ERP_MODULES);
  assert.deepEqual(nav.slice(-2), ['# Administration', 'User Management']);
  assert.equal(nav.includes('Audit Log'), false);
  assert.equal(nav.includes('System Settings'), false);
});

test('User sees only granted modules and no Administration heading', async () => {
  const { nav } = await navigation('user', modulesApi.ERP_MODULES.filter(({ code }) => code === 'customer'));
  assert.deepEqual(nav, ['# Workspace', 'Overview', 'Customers']);
});

test('signed-in name, email and role are shown in the header and sidebar', async () => {
  const user = modulesApi.describeSignedInUser({ first_name: 'Alex', last_name: 'Rivera', email: 'alex@hope.test' });
  const { tree } = await navigation('admin', [], user);
  const all = text(tree);
  assert.match(all, /Alex Rivera/);
  assert.match(all, /alex@hope\.test/);
  let badge = null;
  walk(tree, (node) => { if (node.props?.['aria-label'] === 'Signed-in account') badge = text(node); });
  assert.match(badge, /Alex Rivera · alex@hope\.test/);
  assert.match(badge, /Admin$/);
});

test('header still shows the role when the profile cannot be read', async () => {
  const { tree } = await navigation('user', [], null);
  let badge = null;
  walk(tree, (node) => { if (node.props?.['aria-label'] === 'Signed-in account') badge = text(node); });
  assert.equal(badge, 'User');
});

test('identity helpers format names and role labels safely', () => {
  assert.deepEqual(modulesApi.describeSignedInUser({ first_name: ' alex ', last_name: '', email: 'a@x.test' }), { name: 'alex', email: 'a@x.test', initial: 'A' });
  assert.deepEqual(modulesApi.describeSignedInUser({ first_name: null, last_name: null, email: 'only@x.test' }), { name: 'only@x.test', email: 'only@x.test', initial: 'O' });
  assert.equal(modulesApi.describeSignedInUser({}), null);
  assert.equal(modulesApi.describeSignedInUser(null), null);
  assert.equal(modulesApi.roleLabel('superadmin'), 'Superadmin');
  assert.equal(modulesApi.roleLabel('admin'), 'Admin');
  assert.equal(modulesApi.roleLabel('weird'), 'User');
});
