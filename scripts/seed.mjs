#!/usr/bin/env node
/**
 * Seeds a self-hosted Flagsmith with the Chai Shop demo project, then writes
 * examples/chai-shop/.env.local so the demo app can connect to it.
 *
 * It creates (or reuses, so it is safe to run again):
 *   - a demo user, an organisation, a project and a "Development" environment
 *   - six flags, including a 50/50 multivariate split
 *   - two segments with overrides ("India customers", "Pro members")
 *   - one identity ("asha-beta-tester") with an identity override
 *   - a running experiment, "Annual plan first", on pricing_layout, measured by
 *     subscribe_clicked events stored in this Flagsmith's own Postgres database
 *
 * Usage: pnpm seed
 * Optional env: FLAGSMITH_URL (default http://localhost:8100), SEED_EMAIL, SEED_PASSWORD
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.FLAGSMITH_URL ?? 'http://localhost:8100').replace(/\/$/, '');
const API = `${BASE}/api/v1`;
const EMAIL = process.env.SEED_EMAIL ?? 'demo@chai-shop.local';
const PASSWORD = process.env.SEED_PASSWORD ?? 'ChaiShop-Demo-2026!';

const ORGANISATION = 'Chai & Co.';
const PROJECT = 'Chai Shop';
const ENVIRONMENT = 'Development';

const FEATURES = [
  {
    name: 'hero_headline',
    description: 'Headline at the top of the home page. Pro members see a different one.',
    default_enabled: true,
    initial_value: 'Fresh chai, delivered in 20 minutes.',
  },
  {
    name: 'free_delivery_banner',
    description: 'Free-delivery banner. Off by default, on for customers in India.',
    default_enabled: false,
    initial_value: 'Free delivery on every order today',
  },
  {
    name: 'new_checkout',
    description: 'The new one-tap checkout. Off for everyone except beta testers.',
    default_enabled: false,
  },
  {
    name: 'pricing_layout',
    description: 'Which subscription plan is shown first. A 50/50 split between monthly_first and annual_first.',
    default_enabled: true,
    initial_value: 'monthly_first',
    type: 'MULTIVARIATE',
    // The key is how Experimentation tells variants apart: exposures are counted under it.
    multivariate_options: [{ type: 'unicode', string_value: 'annual_first', key: 'annual_first', default_percentage_allocation: 50 }],
  },
  {
    name: 'chai_of_the_day',
    description: 'Remote config: the chai featured today.',
    default_enabled: true,
    initial_value: 'Kashmiri kahwa',
  },
  {
    name: 'dark_mode',
    description: 'Dark theme for the shop.',
    default_enabled: false,
  },
];

const SEGMENTS = [
  { name: 'India customers', property: 'country', value: 'IN' },
  { name: 'Pro members', property: 'plan', value: 'pro' },
];

const SEGMENT_OVERRIDES = [
  { feature: 'free_delivery_banner', segment: 'India customers', enabled: true },
  {
    feature: 'hero_headline',
    segment: 'Pro members',
    enabled: true,
    value: 'Welcome back, Pro member. Your next chai is on us.',
  },
];

const IDENTITY = {
  identifier: 'asha-beta-tester',
  traits: { country: 'IN', plan: 'free' },
  overrides: [{ feature: 'new_checkout', enabled: true }],
};

const EXPERIMENT = {
  name: 'Annual plan first',
  feature: 'pricing_layout',
  hypothesis: 'Showing the annual plan first gets more visitors to click Subscribe, because it leads with the best value.',
  control: 'monthly_first',
  variant: 'annual_first',
  // Every identified visitor joins, and half of them see the annual plan first.
  rolloutPercentage: 100,
  variantPercentage: 50,
  metric: { name: 'Subscribe clicks', description: 'A visitor clicked Subscribe on a plan.', event: 'subscribe_clicked' },
};

let token = '';

async function request(method, path, body, { auth = true, headers = {}, okStatuses = [] } = {}) {
  const url = path.startsWith('http') ? path : `${API}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && token ? { Authorization: `Token ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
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

async function waitForApi() {
  for (let attempt = 0; attempt < 45; attempt++) {
    try {
      const res = await fetch(`${BASE}/health/liveness`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Flagsmith did not answer at ${BASE}. Start it with: pnpm flagsmith:up`);
}

async function authenticate() {
  const login = await request('POST', '/auth/login/', { email: EMAIL, password: PASSWORD }, { auth: false, okStatuses: [400, 401] });
  if (login.status === 200) return login.data.key;
  const signup = await request(
    'POST',
    '/auth/users/',
    { email: EMAIL, password: PASSWORD, re_password: PASSWORD, first_name: 'Chai', last_name: 'Demo', sign_up_type: 'NO_INVITE' },
    { auth: false },
  );
  return signup.data.key;
}

async function findOrCreate(listPath, createPath, match, payload) {
  const existing = results((await request('GET', listPath)).data).find(match);
  if (existing) return { item: existing, created: false };
  return { item: (await request('POST', createPath, payload)).data, created: true };
}

function log(created, what) {
  console.log(`  ${created ? 'created' : 'exists '}  ${what}`);
}

async function main() {
  console.log(`Seeding Flagsmith at ${BASE}`);
  await waitForApi();
  token = await authenticate();
  console.log(`  signed in as ${EMAIL}`);

  const org = await findOrCreate('/organisations/', '/organisations/', (o) => o.name === ORGANISATION, { name: ORGANISATION });
  log(org.created, `organisation "${ORGANISATION}"`);

  const project = await findOrCreate(
    `/projects/?organisation=${org.item.id}`,
    '/projects/',
    (p) => p.name === PROJECT,
    { name: PROJECT, organisation: org.item.id },
  );
  log(project.created, `project "${PROJECT}"`);
  const projectId = project.item.id;

  const env = await findOrCreate(
    `/environments/?project=${projectId}`,
    '/environments/',
    (e) => e.name === ENVIRONMENT,
    { name: ENVIRONMENT, project: projectId },
  );
  log(env.created, `environment "${ENVIRONMENT}"`);
  const environmentId = env.item.id;
  const environmentKey = env.item.api_key;

  const features = {};
  for (const spec of FEATURES) {
    const { item, created } = await findOrCreate(
      `/projects/${projectId}/features/?page_size=100`,
      `/projects/${projectId}/features/`,
      (f) => f.name === spec.name,
      { project: projectId, ...spec },
    );
    features[spec.name] = item;
    log(created, `flag ${spec.name}`);
  }

  const segments = {};
  for (const spec of SEGMENTS) {
    const { item, created } = await findOrCreate(
      `/projects/${projectId}/segments/?page_size=100`,
      `/projects/${projectId}/segments/`,
      (s) => s.name === spec.name,
      {
        name: spec.name,
        project: projectId,
        rules: [
          {
            type: 'ALL',
            rules: [{ type: 'ANY', rules: [], conditions: [{ property: spec.property, operator: 'EQUAL', value: spec.value }] }],
            conditions: [],
          },
        ],
      },
    );
    segments[spec.name] = item;
    log(created, `segment "${spec.name}" (${spec.property} = ${spec.value})`);
  }

  for (const spec of SEGMENT_OVERRIDES) {
    const feature = features[spec.feature];
    const segment = segments[spec.segment];
    const featureSegment = await findOrCreate(
      `/features/feature-segments/?environment=${environmentId}&feature=${feature.id}`,
      '/features/feature-segments/',
      (fs) => fs.segment === segment.id,
      { feature: feature.id, segment: segment.id, environment: environmentId },
    );
    if (featureSegment.created) {
      await request('POST', '/features/featurestates/', {
        feature: feature.id,
        environment: environmentId,
        feature_segment: featureSegment.item.id,
        enabled: spec.enabled,
        ...(spec.value !== undefined ? { feature_state_value: { type: 'unicode', string_value: spec.value } } : {}),
      });
    }
    log(featureSegment.created, `override ${spec.feature} for segment "${spec.segment}"`);
  }

  // The SDK endpoint creates the identity and stores its traits in one call.
  await request(
    'POST',
    '/identities/',
    {
      identifier: IDENTITY.identifier,
      traits: Object.entries(IDENTITY.traits).map(([trait_key, trait_value]) => ({ trait_key, trait_value })),
    },
    { auth: false, headers: { 'X-Environment-Key': environmentKey } },
  );
  const identity = results(
    (await request('GET', `/environments/${environmentKey}/identities/?q=${encodeURIComponent(IDENTITY.identifier)}`)).data,
  ).find((i) => i.identifier === IDENTITY.identifier);
  if (!identity) throw new Error(`Identity ${IDENTITY.identifier} was not found after creating it`);
  for (const spec of IDENTITY.overrides) {
    const feature = features[spec.feature];
    const { item, created } = await findOrCreate(
      `/environments/${environmentKey}/identities/${identity.id}/featurestates/`,
      `/environments/${environmentKey}/identities/${identity.id}/featurestates/`,
      (fs) => (fs.feature?.id ?? fs.feature) === feature.id,
      { feature: feature.id, enabled: spec.enabled },
    );
    void item;
    log(created, `identity override ${spec.feature} for "${IDENTITY.identifier}"`);
  }

  try {
    await seedExperiment({ projectId, environmentKey, feature: features[EXPERIMENT.feature] });
  } catch (error) {
    // Experimentation is in beta; the rest of the demo works without it.
    console.log(`  skipped  experiment: ${error.message}`);
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const envFile = join(here, '..', 'examples', 'chai-shop', '.env.local');
  writeFileSync(
    envFile,
    [
      '# Written by `pnpm seed`. Local values for the Chai Shop demo.',
      `VITE_FLAGSMITH_API=${API}/`,
      `VITE_FLAGSMITH_ENVIRONMENT_KEY=${environmentKey}`,
      `VITE_FLAGSMITH_DASHBOARD_URL=${BASE}`,
      `VITE_FLAGSMITH_PROJECT_ID=${projectId}`,
      `VITE_FLAGSMITH_ENVIRONMENT_ID=${environmentId}`,
      '',
    ].join('\n'),
  );

  console.log('\nDone.');
  console.log(`  Dashboard:        ${BASE}  (log in as ${EMAIL} / ${PASSWORD})`);
  console.log(`  Environment key:  ${environmentKey}`);
  console.log(`  Wrote             examples/chai-shop/.env.local`);
}

async function seedExperiment({ projectId, environmentKey, feature }) {
  const base = `/environments/${environmentKey}`;
  // Experiments read their events from a data store. Self-hosted Flagsmith can use its own Postgres database.
  const store = await findOrCreate(`${base}/warehouse-connections/`, `${base}/warehouse-connections/`, () => true, {
    warehouse_type: 'postgres',
    config: { source: 'flagsmith_database' },
  });
  log(store.created, `experiment data store "${store.item.name ?? 'Flagsmith database'}"`);

  const { metric: spec } = EXPERIMENT;
  const metric = await findOrCreate(`${base}/experiment-metrics/`, `${base}/experiment-metrics/`, (m) => m.name === spec.name, {
    name: spec.name,
    description: spec.description,
    aggregation: 'occurrence',
    direction: 'up',
    definition: { version: 1, event: spec.event },
  });
  log(metric.created, `metric "${spec.name}" (event ${spec.event})`);

  const options = results((await request('GET', `/projects/${projectId}/features/${feature.id}/mv-options/`)).data);
  const variant = options.find((option) => option.string_value === EXPERIMENT.variant);
  if (!variant) throw new Error(`${EXPERIMENT.feature} has no "${EXPERIMENT.variant}" variant`);
  if (!variant.key) {
    // Without a key, exposures arrive with no variant and Experimentation can't count them.
    // (This endpoint needs every field, even for a partial update.)
    await request('PATCH', `/projects/${projectId}/features/${feature.id}/mv-options/${variant.id}/`, {
      feature: feature.id,
      type: variant.type,
      string_value: variant.string_value,
      default_percentage_allocation: variant.default_percentage_allocation,
      key: EXPERIMENT.variant,
    });
    console.log(`  updated  variant key "${EXPERIMENT.variant}" on ${EXPERIMENT.feature}`);
  }

  const experiment = await findOrCreate(
    `${base}/experiments/`,
    `${base}/experiments/`,
    (x) => x.name === EXPERIMENT.name && x.status !== 'completed',
    {
      feature: feature.id,
      name: EXPERIMENT.name,
      hypothesis: EXPERIMENT.hypothesis,
      metrics: [{ metric: metric.item.id, expected_direction: 'increase' }],
      experiment_rollout: {
        enabled: true,
        rollout_percentage: EXPERIMENT.rolloutPercentage,
        feature_state_value: { type: 'string', value: EXPERIMENT.control },
        multivariate_feature_state_values: [{ multivariate_feature_option: variant.id, percentage_allocation: EXPERIMENT.variantPercentage }],
      },
    },
  );
  log(experiment.created, `experiment "${EXPERIMENT.name}" on ${EXPERIMENT.feature}`);
  if (experiment.item.status === 'created') {
    await request('POST', `${base}/experiments/${experiment.item.id}/start/`);
    console.log(`  started  experiment "${EXPERIMENT.name}"`);
  }
}

main().catch((error) => {
  console.error(`\nSeeding failed: ${error.message}`);
  process.exit(1);
});
