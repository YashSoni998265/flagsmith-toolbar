#!/usr/bin/env node
/**
 * Points the Flagsmith CLI at the demo's self-hosted Flagsmith, so you can run any
 * CLI command against it, like `flagsmith feature create`.
 *
 *   eval "$(node scripts/cli-env.mjs)"     then, for example: flagsmith feature list
 *   node scripts/cli-env.mjs --remove      deletes the key it made
 *
 * It signs in as the demo user, makes an admin API key called "Flagsmith CLI (local
 * demo)", and prints the shell lines that hand it to the CLI. The output ends with
 * `clear`, so the key doesn't stay on screen.
 *
 * Needs `pnpm seed` first. Optional env: FLAGSMITH_URL, SEED_EMAIL, SEED_PASSWORD.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.FLAGSMITH_URL ?? 'http://localhost:8100').replace(/\/$/, '');
const EMAIL = process.env.SEED_EMAIL ?? 'demo@pulseboard.local';
const PASSWORD = process.env.SEED_PASSWORD ?? 'Pulseboard-Demo-2026!';
const ORGANISATION = 'Pulseboard';
const KEY_NAME = 'Flagsmith CLI (local demo)';

async function call(method, path, body, token) {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} answered ${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}
const results = (data) => (Array.isArray(data) ? data : (data?.results ?? []));
/** The CLI only reads a self-hosted key from a variable named after the host, e.g. FLAGSMITH_API_KEY_localhost_8100. */
const keyVariable = () => `FLAGSMITH_API_KEY_${new URL(BASE).host.replace(/-/g, '__').replace(/[.:]/g, '_')}`;
const quote = (value) => `'${String(value).replace(/'/g, `'\\''`)}'`;

try {
  const { key: token } = await call('POST', '/auth/login/', { email: EMAIL, password: PASSWORD });
  const org = results(await call('GET', '/organisations/', null, token)).find((o) => o.name === ORGANISATION);
  if (!org) throw new Error(`there's no "${ORGANISATION}" organisation yet. Run pnpm seed first`);
  const keys = `/organisations/${org.id}/master-api-keys/`;

  if (process.argv.includes('--remove')) {
    const ours = results(await call('GET', keys, null, token)).filter((k) => k.name === KEY_NAME);
    for (const k of ours) await call('DELETE', `${keys}${k.prefix}/`, null, token);
    console.log(`Removed ${ours.length} CLI key${ours.length === 1 ? '' : 's'}.`);
    process.exit(0);
  }

  const env = readFileSync(join(REPO, 'examples', 'pulseboard', '.env.local'), 'utf8');
  const value = (name) => env.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1].trim();
  const apiKey = await call('POST', keys, { name: KEY_NAME, is_admin: true }, token);
  console.log(
    [
      `export FLAGSMITH_API_URL=${quote(BASE)}`,
      `export ${keyVariable()}=${quote(apiKey.key)}`,
      'export FLAGSMITH_NO_INPUT=1',
      `export FLAGSMITH_ORGANISATION=${quote(org.id)}`,
      `export FLAGSMITH_PROJECT=${quote(value('VITE_FLAGSMITH_PROJECT_ID'))}`,
      `export FLAGSMITH_ENVIRONMENT=${quote(value('VITE_FLAGSMITH_ENVIRONMENT_KEY'))}`,
      `alias flagsmith=${quote(`node ${quote(join(REPO, 'node_modules', '@flagsmith', 'cli', 'index.js'))}`)}`,
      `cd ${quote(REPO)}`,
      'clear',
    ].join('\n'),
  );
} catch (error) {
  console.log(`echo ${quote(`cli-env: ${error.message}. Is Flagsmith running? Try pnpm flagsmith:up, then pnpm seed.`)}`);
}
