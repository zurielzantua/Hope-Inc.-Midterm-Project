import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const page = await readFile(new URL('../app/page.tsx', import.meta.url), 'utf8');

test('every in-page link on the landing page points at a section that exists', () => {
  const targets = [...page.matchAll(/href="#([\w-]+)"/g)].map((match) => match[1]);
  assert.ok(targets.length > 0);
  for (const target of new Set(targets)) assert.match(page, new RegExp(`id="${target}"`), `#${target} has no target`);
});

test('landing has no dead buttons: every button submits a form or has a click handler', () => {
  const buttons = [...page.matchAll(/<button\b[^>]*>/gs)].map((match) => match[0]);
  assert.ok(buttons.length > 0);
  for (const button of buttons) assert.match(button, /type="submit"|onClick=/, `dead button: ${button.slice(0, 80)}`);
  for (const label of ['Book Demo', 'Start free trial', 'Watch overview', 'Explore module']) assert.doesNotMatch(page, new RegExp(label));
});

test('hero and header calls to action open Sign In and Register like the prototype', () => {
  const ctas = [...page.matchAll(/<a href="#access-panel" onClick=\{\(\) => openAuthPanel\("(login|register)"\)\}[^>]*>\s*([^<]+?)\s*<\/a>/g)]
    .map((match) => [match[1], match[2]]);
  assert.deepEqual(ctas, [['login', 'Sign In'], ['register', 'Register'], ['login', 'Sign In to Dashboard'], ['register', 'Register']]);
  assert.match(page, /function openAuthPanel\(view: AuthView\) \{\n\s*setActiveTab\(view\);/);
  assert.match(page, /id="access-panel"/);
});

test('the auth tab strip has one column per tab', () => {
  assert.match(page, /\{ id: "login", label: "Login" \},\n\s*\{ id: "register", label: "Register" \},\n\s*\];/);
  assert.match(page, /grid grid-cols-2 gap-1 rounded-sm/);
});
