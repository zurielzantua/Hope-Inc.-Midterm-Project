// S2-DEV-09: check .env.local before `npm run dev` without printing any value.
// Usage: node scripts/check-env.mjs [path-to-env-file]
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? '.env.local';
let text;
try {
  text = readFileSync(file, 'utf8');
} catch {
  console.error(`FAIL ${file} not found. Copy .env.local.example to .env.local and fill it in.`);
  process.exit(1);
}

const env = {};
for (const line of text.split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (match) env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
}

const problems = [];
const placeholder = (value) => !value || /^your[-_]/i.test(value) || value.includes('your-project-ref');
const required = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SECRET_KEY'];
for (const key of required) {
  if (placeholder(env[key])) problems.push(`${key} is missing or still the example placeholder.`);
}

for (const key of ['NEXT_PUBLIC_SUPABASE_URL', 'HOPE_APP_URL']) {
  if (!env[key]) continue;
  try {
    const url = new URL(env[key]);
    if (!['http:', 'https:'].includes(url.protocol)) problems.push(`${key} must be an http(s) URL.`);
  } catch {
    problems.push(`${key} is not a valid URL.`);
  }
}

const secret = env.SUPABASE_SECRET_KEY;
if (secret && !placeholder(secret)) {
  if (secret === env.NEXT_PUBLIC_SUPABASE_ANON_KEY) problems.push('SUPABASE_SECRET_KEY must differ from the public anon key.');
  if (secret.startsWith('sb_publishable_')) problems.push('SUPABASE_SECRET_KEY holds a publishable key; use the server-only secret key.');
}
for (const key of Object.keys(env)) {
  if (key.startsWith('NEXT_PUBLIC_') && /SECRET|SERVICE_ROLE/.test(key)) {
    problems.push(`${key} would expose a server secret to the browser; remove the NEXT_PUBLIC_ prefix.`);
  }
}
for (const key of ['HOPE_FIRST_PASSWORD_SETUP_ENABLED', 'NEXT_PUBLIC_HOPE_GOOGLE_AUTH_ENABLED']) {
  if (env[key] !== undefined && !['true', 'false'].includes(env[key])) problems.push(`${key} must be true or false.`);
}

if (problems.length) {
  for (const problem of problems) console.error(`FAIL ${problem}`);
  process.exit(1);
}
console.log(`PASS ${file}: required Supabase settings are present and no secret is exposed through NEXT_PUBLIC_ variables.`);
