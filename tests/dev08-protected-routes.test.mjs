import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const uri = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const compile = (source) => ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const navigation = uri(`
  export const redirect = (path) => { throw new Error('redirect:' + path); };
  export const notFound = () => { throw new Error('not-found'); };
`);
const permissionServer = uri('export const loadCurrentErpModules = async () => globalThis.__dev08RouteAccess;');
const shell = uri('export const ErpShell = () => null;');
const link = uri('export default function Link(props) { return props.children ?? null; }');
const ui = uri(`
  export function PageHeader({ title, description }) { return [title, description]; }
  export function Panel({ children }) { return children; }
  export function LinkButton(props) { return { type: 'a', props }; }
`);
const jsxRuntime = uri('export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx;');

async function importPage(path, shellImport) {
  const source = (await readFile(new URL(path, import.meta.url), 'utf8'))
    .replace("from '@/app/ui'", `from '${ui}'`)
    .replace("from 'next/navigation'", `from '${navigation}'`)
    .replace("from 'next/link'", `from '${link}'`)
    .replace("from '@/lib/auth/erp-modules-server'", `from '${permissionServer}'`)
    .replace("from '@/lib/auth/erp-modules'", `from '${uri(compile(await readFile(new URL('../lib/auth/erp-modules.ts', import.meta.url), 'utf8')))}'`)
    .replace(`from '${shellImport}'`, `from '${shell}'`);
  return import(uri(compile(source).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));
}

const modulePage = await importPage('../app/erp/modules/[moduleCode]/page.tsx', '../../erp-shell');
const settingsPage = await importPage('../app/erp/settings/page.tsx', '../erp-shell');

test('direct module URL is available only with an assigned right in that module', async () => {
  globalThis.__dev08RouteAccess = {
    role: 'user', unavailable: false,
    modules: [{ code: 'customer', slug: 'customer', href: '/erp/modules/customer', name: 'Customer Management' }],
  };
  const page = await modulePage.default({ params: Promise.resolve({ moduleCode: 'customer' }) });
  assert.equal(page.props.currentPath, '/erp/modules/customer');

  globalThis.__dev08RouteAccess.modules = [];
  await assert.rejects(
    () => modulePage.default({ params: Promise.resolve({ moduleCode: 'customer' }) }),
    /not-found/,
  );
});

test('direct settings URL shows Admins a Superadmin-only page and allows Superadmins', async () => {
  for (const role of ['admin', 'user']) {
    globalThis.__dev08RouteAccess = { role, modules: [], unavailable: false };
    const denied = await settingsPage.default();
    assert.equal(denied.props.currentPath, '/erp/settings');
    const text = JSON.stringify(denied);
    assert.match(text, /Superadmin only/);
    assert.doesNotMatch(text, /\/erp\/settings\/audit-log|Open Audit Log/, `${role} gets no settings content`);
  }

  globalThis.__dev08RouteAccess = { role: 'superadmin', modules: [], unavailable: false };
  const page = await settingsPage.default();
  assert.equal(page.props.currentPath, '/erp/settings');
});

test('unverified direct-route requests redirect before rendering protected pages', async () => {
  globalThis.__dev08RouteAccess = null;
  await assert.rejects(
    () => modulePage.default({ params: Promise.resolve({ moduleCode: 'customer' }) }),
    /redirect:\//,
  );
  await assert.rejects(() => settingsPage.default(), /redirect:\//);
});

// The ERP not-found page renders for every notFound() under /erp.
async function importNotFound() {
  const source = (await readFile(new URL('../app/erp/not-found.tsx', import.meta.url), 'utf8'))
    .replace("from '@/app/ui'", `from '${ui}'`)
    .replace("from '@/lib/auth/erp-modules-server'", `from '${permissionServer}'`)
    .replace("from './erp-shell'", `from '${shell}'`);
  return import(uri(compile(source).replace('from "react/jsx-runtime"', `from '${jsxRuntime}'`)));
}
const notFoundPage = await importNotFound();
const texts = (node) => {
  if (node == null || typeof node === 'boolean') return [];
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (typeof node.type === 'function') return texts(node.type(node.props));
  return texts(node.props?.children);
};
const links = (node) => {
  if (node == null || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(links);
  const own = node.props?.href ? [node.props.href] : [];
  return [...own, ...links(node.props?.children)];
};

test('ERP not-found keeps the sidebar and offers a way back to the Dashboard', async () => {
  globalThis.__dev08RouteAccess = { role: 'user', unavailable: false, modules: [{ code: 'customer', slug: 'customer', href: '/erp/modules/customer', name: 'Customer Management' }] };
  const page = await notFoundPage.default();
  assert.equal(page.props.role, 'user');
  assert.deepEqual(page.props.modules, globalThis.__dev08RouteAccess.modules);
  const text = texts(page.props.children).join(' ');
  assert.match(text, /This page isn't available for your account/);
  assert.match(text, /Back to Dashboard/);
  assert.ok(links(page.props.children).includes('/erp'));
  // The same wording is used whether a record is missing or forbidden.
  assert.doesNotMatch(text, /does not exist|was deleted|no record|could not be found/i);
});

test('ERP not-found without a verified session still renders the friendly message', async () => {
  globalThis.__dev08RouteAccess = null;
  const page = await notFoundPage.default();
  const text = texts(page).join(' ');
  assert.match(text, /This page isn't available for your account/);
  assert.ok(links(page).includes('/erp'));
});

test('unknown /erp addresses use the friendly ERP not-found page', async () => {
  const source = await readFile(new URL('../app/erp/[...rest]/page.tsx', import.meta.url), 'utf8');
  assert.match(source, /from 'next\/navigation'/);
  const catchAll = await import(uri(compile(source.replace("from 'next/navigation'", `from '${navigation}'`))));
  assert.throws(() => catchAll.default(), /not-found/);
});
