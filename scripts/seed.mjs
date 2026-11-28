#!/usr/bin/env node
/**
 * Seeds a self-hosted Flagsmith with the Pulseboard demo, then writes
 * examples/pulseboard/.env.local so the app can connect to it.
 *
 * The Flagsmith CLI (@flagsmith/cli) creates the project, the environment, 29 flags,
 * 8 segments, every override and the demo customers. The REST API covers what the
 * CLI doesn't: signing up, the organisation, a short-lived admin API key for the
 * CLI, and the "Annual plan first" experiment.
 *
 * Running it again puts the demo back to its starting state. It never duplicates
 * anything.
 *
 * Usage: pnpm seed
 * Optional env: FLAGSMITH_URL (default http://localhost:8100), SEED_EMAIL, SEED_PASSWORD
 *
 * Flagsmith Cloud: `pnpm seed:cloud` seeds the same demo into your Cloud organisation for
 * the live demo, and writes examples/pulseboard/.env.pages. The CLI signs in with the
 * account from `pnpm exec flagsmith login`, and the experiment stays on self-hosted
 * Flagsmith. Optional env: SEED_ORGANISATION (id or name; default: your first one) and
 * SEED_PROJECT (default "Pulseboard"; Cloud's free plan has one project, so name yours).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'examples', 'pulseboard');
const CLI = join(ROOT, 'node_modules', '@flagsmith', 'cli', 'index.js');
const BASE = (process.env.FLAGSMITH_URL ?? 'http://localhost:8100').replace(/\/$/, '');
const API = `${BASE}/api/v1`;
// Flagsmith Cloud: the CLI uses your own login, and the live demo's settings go to .env.pages.
const CLOUD = new URL(BASE).host === 'api.flagsmith.com';
const EMAIL = process.env.SEED_EMAIL ?? 'demo@pulseboard.local';
const PASSWORD = process.env.SEED_PASSWORD ?? 'Pulseboard-Demo-2026!';

const ORGANISATION = 'Pulseboard';
const PROJECT = 'Pulseboard';
const ENVIRONMENT = 'Development';
const USERS = JSON.parse(readFileSync(join(APP, 'src', 'demo-users.json'), 'utf8'));

/** The app reads this flag, but nobody created it: a deliberate mistake for the toolbar's setup check. */
const MISSING_FLAG = 'weekly_digest';

const AI_ROLLOUT = 'AI Insights rollout';

const SEGMENTS = [
  { name: 'Pro plan', description: 'Workspaces on Pro.', conditions: [['plan', 'EQUAL', 'pro']] },
  { name: 'Enterprise plan', description: 'Workspaces on Enterprise.', conditions: [['plan', 'EQUAL', 'enterprise']] },
  { name: 'Paid plans', description: 'Pro and Enterprise.', conditions: [['plan', 'IN', 'pro,enterprise']] },
  { name: 'India customers', description: 'Billing country is India.', conditions: [['country', 'EQUAL', 'IN']] },
  {
    name: 'EU customers',
    description: 'Billing country is in the EU.',
    conditions: [['country', 'IN', 'AT,BE,DE,DK,ES,FI,FR,IE,IT,NL,PL,PT,SE']],
  },
  { name: 'Beta program', description: 'Customers who joined the beta program.', conditions: [['beta', 'EQUAL', 'true']] },
  { name: 'New workspaces', description: 'Workspaces created in the last 14 days.', conditions: [['workspace_age_days', 'LESS_THAN', '14']] },
  {
    name: AI_ROLLOUT,
    description: 'Half of Pro users, picked by Flagsmith.',
    // A percentage split normally has no property, but Flagsmith 2.295.2 answers 500 to that
    // (the segment serializer reads condition["property"]). "$.identity.key" is what the
    // engine hashes for a split anyway, so the result is the same.
    conditions: [
      ['plan', 'EQUAL', 'pro'],
      ['$.identity.key', 'PERCENTAGE_SPLIT', '50'],
    ],
  },
];

/**
 * Every flag and its starting state. Values are typed: numbers are stored as integers.
 * segments: [segment, enabled, value?]; identities: [identifier, enabled].
 */
const FLAGS = [
  // The app shell, on every page.
  { name: 'announcement_bar', description: 'Text of the bar at the top of every page. Off hides the bar.', enabled: true, value: 'New: funnels now support up to 10 steps.' },
  { name: 'dark_mode', description: 'Dark theme for the whole app.', enabled: false },
  { name: 'command_palette', description: 'The ⌘K search in the top bar. Fully rolled out, ready to clean up.', enabled: true },
  { name: 'support_chat', description: 'Kill switch for "Chat with support".', enabled: true },
  // Overview
  {
    name: 'ai_insights',
    description: 'AI Insights on the overview. On for Enterprise, rolling out to half of Pro.',
    enabled: false,
    segments: [
      ['Enterprise plan', true],
      [AI_ROLLOUT, true],
    ],
  },
  { name: 'chart_style', description: 'Remote config: area, line or bar for the main chart.', enabled: true, value: 'area' },
  {
    name: 'kpi_cards',
    description: 'Remote config (JSON): which KPI cards the overview shows, in order.',
    enabled: true,
    value: '["active_users","new_signups","conversion_rate","retention_d30"]',
  },
  {
    name: 'data_retention_days',
    description: 'Days of data each plan keeps.',
    enabled: true,
    value: 30,
    segments: [
      ['Pro plan', true, 90],
      ['Enterprise plan', true, 365],
    ],
  },
  { name: 'realtime_updates', description: 'Kill switch for the live visitor count.', enabled: true },
  { name: 'onboarding_checklist', description: 'Set-up checklist for new workspaces.', enabled: false, segments: [['New workspaces', true]] },
  // Reports
  {
    name: 'report_builder_v2',
    description: 'The new report builder, in early access for named customers.',
    enabled: false,
    identities: [['asha@fernhill.io', true]],
  },
  { name: 'csv_export', description: 'Export reports as CSV. Paid plans.', enabled: false, segments: [['Paid plans', true]] },
  { name: 'scheduled_reports', description: 'Email reports on a schedule. Enterprise.', enabled: false, segments: [['Enterprise plan', true]] },
  {
    name: 'funnel_step_limit',
    description: 'The most steps a funnel can have.',
    enabled: true,
    value: 3,
    segments: [
      ['Pro plan', true, 10],
      ['Enterprise plan', true, 20],
    ],
  },
  // Team
  {
    name: 'seat_limit',
    description: 'Seats included in the plan.',
    enabled: true,
    value: 3,
    segments: [
      ['Pro plan', true, 25],
      ['Enterprise plan', true, 500],
    ],
  },
  { name: 'sso_login', description: 'SAML single sign-on. Enterprise.', enabled: false, segments: [['Enterprise plan', true]] },
  { name: 'audit_log', description: 'A log of every change in the workspace. Enterprise.', enabled: false, segments: [['Enterprise plan', true]] },
  { name: 'guest_access', description: 'Read-only guests. Paid plans.', enabled: false, segments: [['Paid plans', true]] },
  // Billing
  {
    name: 'pricing_layout',
    description: 'Experiment "Annual plan first": which billing period the plans lead with.',
    enabled: true,
    value: 'monthly_first',
    // The key is how Experimentation tells variants apart: exposures are counted under it.
    variants: [{ key: 'annual_first', value: 'annual_first', weight: 50 }],
  },
  { name: 'annual_discount', description: 'Percent off for paying yearly.', enabled: true, value: 20 },
  { name: 'trial_days', description: 'Length of the Pro trial, in days.', enabled: true, value: 14 },
  { name: 'upi_autopay', description: 'UPI AutoPay at checkout. Customers in India.', enabled: false, segments: [['India customers', true]] },
  // Settings
  { name: 'slack_integration', description: "Kill switch for the Slack integration. Off while Slack's API has an incident.", enabled: false },
  { name: 'eu_data_residency', description: 'Host data in Frankfurt. Customers in the EU.', enabled: false, segments: [['EU customers', true]] },
  { name: 'webhooks_v2', description: 'New webhooks with retries and signing. Beta program.', enabled: false, segments: [['Beta program', true]] },
  {
    name: 'api_rate_limit',
    description: 'API requests allowed per minute.',
    enabled: true,
    value: 100,
    segments: [
      ['Pro plan', true, 1000],
      ['Enterprise plan', true, 10000],
    ],
  },
  // Read by Pulseboard's other apps, never by the web app.
  { name: 'mobile_offline_sync', description: 'Offline sync in the mobile app. The web app never reads it.', enabled: true },
  { name: 'ingest_batch_size', description: 'Events per batch in the ingestion service. The web app never reads it.', enabled: true, value: 500 },
  { name: 'legacy_charts', description: 'The old chart engine. Off everywhere and safe to delete.', enabled: false },
];

const EXPERIMENT = {
  name: 'Annual plan first',
  feature: 'pricing_layout',
  hypothesis: 'Leading with the annual plan gets more Free workspaces to click Subscribe, because it shows the best value first.',
  control: 'monthly_first',
  variant: 'annual_first',
  // Every identified user joins, and half of them see the annual plan first.
  rolloutPercentage: 100,
  variantPercentage: 50,
  metrics: [
    {
      name: 'Subscribe clicks',
      description: 'Someone clicked Subscribe on a plan.',
      event: 'subscribe_clicked',
      direction: 'up',
      expected: 'increase',
    },
    {
      // A guardrail: if leading with annual confuses people, they ask for help more.
      name: 'Help requests',
      description: 'Someone asked for help on the plans page.',
      event: 'help_requested',
      direction: 'down',
      expected: 'not_increase',
    },
  ],
};

// ---------------------------------------------------------------- REST API

let token = '';

async function request(method, path, body, { auth = true, okStatuses = [] } = {}) {
  const url = path.startsWith('http') ? path : `${API}${path}`;
  const init = {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Token ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(url, init);
      break;
    } catch (error) {
      // A kept-alive connection can go stale while the CLI runs; try again on a new one.
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok && !okStatuses.includes(res.status)) {
    throw new Error(`${method} ${url} failed with ${res.status}: ${typeof data === 'string' ? data.slice(0, 300) : JSON.stringify(data)}`);
  }
  return { status: res.status, data };
}

const results = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

async function findOrCreate(listPath, createPath, match, payload) {
  const existing = results((await request('GET', listPath)).data).find(match);
  if (existing) return { item: existing, created: false };
  return { item: (await request('POST', createPath, payload)).data, created: true };
}

async function waitForApi() {
  for (let attempt = 0; attempt < 45; attempt++) {
    try {
      if ((await fetch(`${BASE}/health/liveness`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Flagsmith did not answer at ${BASE}. Start it with: pnpm flagsmith:up`);
}

async function authenticate() {
  const login = await request('POST', '/auth/login/', { email: EMAIL, password: PASSWORD }, { auth: false, okStatuses: [400, 401] });
  if (login.status === 200) return login.data.key;
  const signup = await request(
    'POST',
    '/auth/users/',
    { email: EMAIL, password: PASSWORD, re_password: PASSWORD, first_name: 'Pulseboard', last_name: 'Demo', sign_up_type: 'NO_INVITE' },
    { auth: false },
  );
  return signup.data.key;
}

// ---------------------------------------------------------------- Flagsmith CLI

const cliEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('FLAGSMITH_')));
cliEnv.FLAGSMITH_API_URL = BASE;
cliEnv.FLAGSMITH_NO_INPUT = '1';

/** The CLI only uses a self-hosted key from a variable named after the host, e.g. FLAGSMITH_API_KEY_localhost_8100. */
function keyVariable(base) {
  const { host } = new URL(base);
  return host === 'api.flagsmith.com' ? 'FLAGSMITH_API_KEY' : `FLAGSMITH_API_KEY_${host.replace(/-/g, '__').replace(/[.:]/g, '_')}`;
}

function flagsmith(args, { json = false } = {}) {
  const run = spawnSync(process.execPath, [CLI, ...args, ...(json ? ['--json'] : [])], { env: cliEnv, encoding: 'utf8' });
  // Some CLI errors exit with 0 and print only to stderr, so empty JSON output counts as a failure too.
  if (run.status !== 0 || (json && !run.stdout.trim())) {
    const detail = String(run.stderr || run.stdout || run.error?.message || 'no output').trim().split('\n')[0];
    throw new Error(`flagsmith ${args.join(' ')}: ${detail}`);
  }
  return json ? JSON.parse(run.stdout) : run.stdout;
}

/** --value and --type arguments, so numbers are stored as integers. */
function valueArgs(value) {
  if (value === undefined) return [];
  return ['--value', String(value), '--type', typeof value === 'number' ? 'integer' : 'string'];
}

function segmentRules(conditions) {
  return JSON.stringify({
    type: 'ALL',
    rules: conditions.map(([property, operator, value]) => ({ type: 'ANY', conditions: [{ property, operator, value }] })),
  });
}

/**
 * Where Flagsmith puts an identity in a percentage split, from 0 to 100. It's
 * Flagsmith's own formula: an MD5 of the segment's id and the identity's key.
 */
function splitPercentage(segmentId, identityKey) {
  const hash = BigInt(`0x${createHash('md5').update(`${segmentId},${identityKey}`).digest('hex')}`);
  return (Number(hash % 9999n) / 9998) * 100;
}

function log(state, what) {
  console.log(`  ${state.padEnd(8)} ${what}`);
}

// ---------------------------------------------------------------- seed

async function main() {
  console.log(`Seeding Flagsmith at ${BASE}`);
  if (CLOUD) {
    // No admin key is made: the CLI signs in with the account from `pnpm exec flagsmith login`.
    const organisations = flagsmith(['organisation', 'list'], { json: true });
    const wanted = process.env.SEED_ORGANISATION;
    const org = wanted ? organisations.find((o) => String(o.id) === wanted || o.name === wanted) : organisations[0];
    if (!org) throw new Error('No Flagsmith Cloud organisation found. Sign in first: pnpm exec flagsmith login');
    cliEnv.FLAGSMITH_ORGANISATION = String(org.id);
    log('using', `organisation "${org.name}"`);
    await seedWithCli();
    return;
  }
  await waitForApi();
  token = await authenticate();
  console.log(`  signed in as ${EMAIL}`);

  const org = await findOrCreate('/organisations/', '/organisations/', (o) => o.name === ORGANISATION, { name: ORGANISATION });
  log(org.created ? 'created' : 'exists', `organisation "${ORGANISATION}"`);

  // A short-lived admin API key for the CLI, deleted when the seed finishes.
  const apiKey = (await request('POST', `/organisations/${org.item.id}/master-api-keys/`, { name: 'pnpm seed (deleted when it finishes)', is_admin: true })).data;
  cliEnv[keyVariable(BASE)] = apiKey.key;
  cliEnv.FLAGSMITH_ORGANISATION = String(org.item.id);
  try {
    await seedWithCli();
  } finally {
    await request('DELETE', `/organisations/${org.item.id}/master-api-keys/${apiKey.prefix}/`, undefined, { okStatuses: [404] });
  }
}

async function seedWithCli() {
  const projectName = process.env.SEED_PROJECT || PROJECT;
  let project = flagsmith(['project', 'list'], { json: true }).find((p) => p.name === projectName);
  const projectExisted = Boolean(project);
  if (!project) {
    try {
      project = flagsmith(['project', 'create', projectName], { json: true });
    } catch (error) {
      // Flagsmith Cloud's free plan has one project.
      throw new Error(`${error.message}\n  To use a project you already have: SEED_PROJECT="<its name>" pnpm seed:cloud`);
    }
  }
  log(projectExisted ? 'exists' : 'created', `project "${projectName}"`);
  cliEnv.FLAGSMITH_PROJECT = String(project.id);

  let env = flagsmith(['environment', 'list'], { json: true }).find((e) => e.name === ENVIRONMENT);
  log(env ? 'exists' : 'created', `environment "${ENVIRONMENT}"`);
  env ??= flagsmith(['environment', 'create', ENVIRONMENT], { json: true });
  cliEnv.FLAGSMITH_ENVIRONMENT = env.api_key;

  // Flags, each reset to its starting state.
  const features = new Map(flagsmith(['feature', 'list'], { json: true }).map((f) => [f.name, f]));
  for (const flag of FLAGS) {
    const isNew = !features.has(flag.name);
    if (isNew) {
      const created = flagsmith(
        ['feature', 'create', flag.name, '--description', flag.description, ...(flag.enabled ? ['--enabled'] : []), ...(flag.value !== undefined ? ['--value', String(flag.value)] : [])],
        { json: true },
      );
      features.set(flag.name, created);
      for (const variant of flag.variants ?? []) {
        // `feature create --variants` drops the key, so variants are added one by one with --key.
        flagsmith(['feature', 'variant', 'add', flag.name, '--value', variant.value, '--key', variant.key, '--weight', String(variant.weight), '--yes']);
      }
    }
    flagsmith(['flag', 'update', flag.name, flag.enabled ? '--enable' : '--disable', ...valueArgs(flag.value), '--yes']);
    log(isNew ? 'created' : 'reset', `flag ${flag.name}`);
  }
  if (features.has(MISSING_FLAG)) {
    flagsmith(['feature', 'delete', MISSING_FLAG, '--yes']);
    log('removed', `flag ${MISSING_FLAG}, so the setup check has a missing flag to find`);
  }

  // Segments, with their rules reset.
  const segments = new Map(flagsmith(['segment', 'list'], { json: true }).map((s) => [s.name, s]));
  for (const spec of SEGMENTS) {
    const existing = segments.get(spec.name);
    if (existing) {
      flagsmith(['segment', 'update', String(existing.id), '--rules', segmentRules(spec.conditions), '--yes']);
      log('exists', `segment "${spec.name}"`);
    } else {
      segments.set(spec.name, flagsmith(['segment', 'create', spec.name, '--rules', segmentRules(spec.conditions), '--description', spec.description], { json: true }));
      log('created', `segment "${spec.name}"`);
    }
  }

  // Real customers, stored with their traits. `evaluate --persist` saves the identity.
  for (const customer of USERS.customers) {
    flagsmith(['evaluate', '--identity', customer.identifier, '--persist', ...Object.entries(customer.traits).flatMap(([key, value]) => ['--trait', `${key}=${value}`])]);
    if (CLOUD) {
      // On Flagsmith Cloud, `evaluate --persist` saves the identity without its traits, so they're
      // saved the way the JS SDK saves them.
      const res = await fetch('https://edge.api.flagsmith.com/api/v1/identities/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Environment-Key': env.api_key },
        body: JSON.stringify({
          identifier: customer.identifier,
          traits: Object.entries(customer.traits).map(([trait_key, trait_value]) => ({ trait_key, trait_value })),
        }),
      });
      if (!res.ok) throw new Error(`Saving ${customer.identifier}'s traits failed with ${res.status}`);
    }
    log('saved', `customer ${customer.identifier}`);
  }

  await ensureRolloutStory(env, segments);

  for (const flag of FLAGS) {
    for (const [segment, enabled, value] of flag.segments ?? []) {
      flagsmith(['flag', 'update', flag.name, '--segment', String(segments.get(segment).id), enabled ? '--enable' : '--disable', ...valueArgs(value), '--yes']);
      log('set', `${flag.name} for segment "${segment}"${value !== undefined ? ` = ${value}` : ''}`);
    }
    for (const [identifier, enabled] of flag.identities ?? []) {
      flagsmith(['flag', 'update', flag.name, '--identifier', identifier, enabled ? '--enable' : '--disable', '--yes']);
      log('set', `${flag.name} for ${identifier}`);
    }
  }

  if (CLOUD) {
    log('skipped', 'experiment: the demo runs it on self-hosted Flagsmith');
  } else {
    try {
      await seedExperiment({ projectId: project.id, environmentKey: env.api_key, featureId: features.get(EXPERIMENT.feature).id });
    } catch (error) {
      // Experimentation is in beta; the rest of the demo works without it.
      log('skipped', `experiment: ${error.message}`);
    }
  }

  // A snapshot of the signed-in user's flags, so Pulseboard's first paint never waits for the
  // network. `flagsmith evaluate --js` prints the state the JS SDK hydrates from.
  const snapshot = flagsmith(['evaluate', '--identity', USERS.signedIn.identifier, '--js', ...Object.entries(USERS.signedIn.traits).flatMap(([key, value]) => ['--trait', `${key}=${value}`])]);
  JSON.parse(snapshot); // fail loudly if the CLI ever prints something else
  log('saved', `a snapshot of ${USERS.signedIn.identifier}'s flags, for an instant first paint`);

  const state = `VITE_FLAGSMITH_STATE=${Buffer.from(snapshot.trim()).toString('base64')}`;
  const file = CLOUD ? '.env.pages' : '.env.local';
  const lines = CLOUD
    ? [
        '# Written by `pnpm seed:cloud`, for the live demo (`pnpm --filter pulseboard build:pages`).',
        '# A client-side environment key is public by design, so this file is committed.',
        '# No dashboard URL: visitors can\'t open the owner\'s Flagsmith Cloud account.',
        'VITE_FLAGSMITH_API=https://edge.api.flagsmith.com/api/v1/',
        'VITE_FLAGSMITH_EVENTS_API=https://events.api.flagsmith.com/',
        `VITE_FLAGSMITH_ENVIRONMENT_KEY=${env.api_key}`,
        state,
      ]
    : [
        '# Written by `pnpm seed`. Local values for the Pulseboard demo.',
        `VITE_FLAGSMITH_API=${API}/`,
        `VITE_FLAGSMITH_ENVIRONMENT_KEY=${env.api_key}`,
        `VITE_FLAGSMITH_DASHBOARD_URL=${BASE}`,
        `VITE_FLAGSMITH_PROJECT_ID=${project.id}`,
        `VITE_FLAGSMITH_ENVIRONMENT_ID=${env.id}`,
        state,
      ];
  writeFileSync(join(APP, file), [...lines, ''].join('\n'));

  console.log('\nDone.');
  if (CLOUD) {
    console.log(`  Dashboard:        https://app.flagsmith.com/project/${project.id}/environment/${env.api_key}/features`);
  } else {
    console.log(`  Dashboard:        ${BASE}  (log in as ${EMAIL} / ${PASSWORD})`);
  }
  console.log(`  Environment key:  ${env.api_key}`);
  console.log(`  Wrote             examples/pulseboard/${file}`);
}

/**
 * The demo's support ticket needs Kabir inside the 50% AI Insights rollout and Priya
 * outside it. Flagsmith buckets by hashing the segment's id with the user, so if this
 * segment buckets them the other way, it's replaced: a new segment has a new id, and
 * so a new hash.
 */
async function ensureRolloutStory(env, segments) {
  const [priya, kabir] = USERS.customers;
  // New environments hash "<environment key>_<identifier>". Older ones hash a stored identity's database id.
  const keyFor = async (identifier) => {
    if (env.use_identity_composite_key_for_hashing !== false) return `${env.api_key}_${identifier}`;
    const found = results((await request('GET', `/environments/${env.api_key}/identities/?q=${encodeURIComponent(identifier)}`)).data);
    const identity = found.find((item) => item.identifier === identifier);
    if (!identity) throw new Error(`Customer ${identifier} wasn't saved`);
    return String(identity.id);
  };
  const kabirKey = await keyFor(kabir.identifier);
  const priyaKey = await keyFor(priya.identifier);
  const spec = SEGMENTS.find((s) => s.name === AI_ROLLOUT);
  for (let attempt = 1; attempt <= 60; attempt++) {
    const id = segments.get(AI_ROLLOUT).id;
    const kabirAt = splitPercentage(id, kabirKey);
    const priyaAt = splitPercentage(id, priyaKey);
    if (kabirAt <= 50 && priyaAt > 50) {
      log('checked', `"${AI_ROLLOUT}": Kabir is in the 50% (${kabirAt.toFixed(1)}), Priya isn't (${priyaAt.toFixed(1)})`);
      return;
    }
    flagsmith(['segment', 'delete', String(id), '--yes']);
    segments.set(AI_ROLLOUT, flagsmith(['segment', 'create', AI_ROLLOUT, '--rules', segmentRules(spec.conditions), '--description', spec.description], { json: true }));
  }
  throw new Error(`Could not place Kabir inside and Priya outside "${AI_ROLLOUT}"`);
}

async function seedExperiment({ projectId, environmentKey, featureId }) {
  const base = `/environments/${environmentKey}`;
  // Experiments read their events from a data store. Self-hosted Flagsmith can use its own Postgres database.
  const store = await findOrCreate(`${base}/warehouse-connections/`, `${base}/warehouse-connections/`, () => true, {
    warehouse_type: 'postgres',
    config: { source: 'flagsmith_database' },
  });
  log(store.created ? 'created' : 'exists', 'experiment data store (this Flagsmith\'s own database)');

  const metrics = [];
  for (const spec of EXPERIMENT.metrics) {
    const metric = await findOrCreate(`${base}/experiment-metrics/`, `${base}/experiment-metrics/`, (m) => m.name === spec.name, {
      name: spec.name,
      description: spec.description,
      aggregation: 'occurrence',
      direction: spec.direction,
      definition: { version: 1, event: spec.event },
    });
    metrics.push({ metric: metric.item.id, expected_direction: spec.expected });
    log(metric.created ? 'created' : 'exists', `metric "${spec.name}" (event ${spec.event})`);
  }

  const options = results((await request('GET', `/projects/${projectId}/features/${featureId}/mv-options/`)).data);
  const variant = options.find((option) => option.string_value === EXPERIMENT.variant);
  if (!variant) throw new Error(`${EXPERIMENT.feature} has no "${EXPERIMENT.variant}" variant`);
  if (!variant.key) {
    // Without a key, exposures arrive with no variant and Experimentation can't count them.
    // This endpoint needs every field, even for a partial update.
    await request('PATCH', `/projects/${projectId}/features/${featureId}/mv-options/${variant.id}/`, {
      feature: featureId,
      type: variant.type,
      string_value: variant.string_value,
      default_percentage_allocation: variant.default_percentage_allocation,
      key: EXPERIMENT.variant,
    });
    log('updated', `variant key "${EXPERIMENT.variant}" on ${EXPERIMENT.feature}`);
  }

  const spec = {
    feature: featureId,
    name: EXPERIMENT.name,
    hypothesis: EXPERIMENT.hypothesis,
    metrics,
    experiment_rollout: {
      enabled: true,
      rollout_percentage: EXPERIMENT.rolloutPercentage,
      feature_state_value: { type: 'string', value: EXPERIMENT.control },
      multivariate_feature_state_values: [{ multivariate_feature_option: variant.id, percentage_allocation: EXPERIMENT.variantPercentage }],
    },
  };
  const experiment = await findOrCreate(`${base}/experiments/`, `${base}/experiments/`, (x) => x.name === EXPERIMENT.name && x.status !== 'completed', spec);
  log(experiment.created ? 'created' : 'exists', `experiment "${EXPERIMENT.name}" on ${EXPERIMENT.feature}`);
  if (experiment.item.status === 'created') {
    await request('POST', `${base}/experiments/${experiment.item.id}/start/`);
    log('started', `experiment "${EXPERIMENT.name}"`);
  }
  // Only a new experiment is checked, so one that's already running never loses its results.
  if (experiment.created) await ensurePricingStory({ base, environmentKey, experiment: experiment.item, spec });
}

/**
 * The demo's Compare step also needs Kabir and Priya on different sides of the
 * experiment: Kabir sees the annual plan first, Priya the monthly one. Flagsmith
 * picks each user's version by hashing the experiment's own override with the user,
 * so if this new experiment puts them the other way, it's made again.
 */
async function ensurePricingStory({ base, environmentKey, experiment, spec }) {
  const [priya, kabir] = USERS.customers;
  const versionFor = async (identifier) => {
    const res = await fetch(`${API}/identities/?identifier=${encodeURIComponent(identifier)}`, { headers: { 'X-Environment-Key': environmentKey } });
    if (!res.ok) throw new Error(`Evaluating ${identifier} failed with ${res.status}`);
    return (await res.json()).flags.find((flag) => flag.feature.name === EXPERIMENT.feature)?.feature_state_value;
  };
  let current = experiment;
  for (let attempt = 1; attempt <= 20; attempt++) {
    const kabirSees = await versionFor(kabir.identifier);
    const priyaSees = await versionFor(priya.identifier);
    if (kabirSees === EXPERIMENT.variant && priyaSees === EXPERIMENT.control) {
      log('checked', `"${EXPERIMENT.name}": Kabir sees ${kabirSees}, Priya sees ${priyaSees}`);
      return;
    }
    // It has no results yet. A running experiment can't be deleted, so it's paused first.
    await request('POST', `${base}/experiments/${current.id}/pause/`);
    await request('DELETE', `${base}/experiments/${current.id}/`);
    current = (await request('POST', `${base}/experiments/`, spec)).data;
    await request('POST', `${base}/experiments/${current.id}/start/`);
  }
  throw new Error(`Could not put Kabir and Priya on different sides of "${EXPERIMENT.name}"`);
}

main().catch((error) => {
  console.error(`\nSeeding failed: ${error.message}`);
  process.exit(1);
});
