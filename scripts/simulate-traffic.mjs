#!/usr/bin/env node
/**
 * Sends simulated visitors to Pulseboard's plans page, through the "Annual plan
 * first" experiment, so the self-hosted Flagsmith has data to analyse.
 *
 * Each visitor is a transient identity, so Flagsmith saves no users. Flagsmith
 * itself decides who joins the experiment and which version they see, exactly as
 * it does for the app. Each visitor then records an exposure; some click
 * Subscribe, and a few ask for help (the guardrail metric). The rates are this
 * script's assumption, stated below, so the result is whatever Flagsmith's stats
 * engine concludes from that behaviour. It's simulated traffic, and says so.
 *
 * Visits are spread from the experiment's start (at most two days back) until now,
 * so Flagsmith's charts show a timeline. `pnpm simulate 0` sends nobody and just
 * prints Flagsmith's current analysis.
 *
 * Usage: pnpm simulate [visitors]       (default 3000)
 * Needs `pnpm seed` first. Optional env: FLAGSMITH_URL, SEED_EMAIL, SEED_PASSWORD.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VISITORS = Number(process.argv[2] ?? 3000);
/** The behaviour being simulated: how often each version's visitors click Subscribe. */
const CLICK_RATE = { control: 0.1, annual_first: 0.14 };
/** The guardrail: how often visitors ask for help. The same for both versions, so it shouldn't move. */
const HELP_RATE = 0.04;
const FEATURE = 'pricing_layout';
const EXPERIMENT = 'Annual plan first';

const here = dirname(fileURLToPath(import.meta.url));
const envText = readFileSync(join(here, '..', 'examples', 'pulseboard', '.env.local'), 'utf8');
const envValue = (name) => envText.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim();
const API = (process.env.FLAGSMITH_URL ? `${process.env.FLAGSMITH_URL.replace(/\/$/, '')}/api/v1/` : envValue('VITE_FLAGSMITH_API')) ?? '';
const ENVIRONMENT_KEY = envValue('VITE_FLAGSMITH_ENVIRONMENT_KEY');
if (!API || !ENVIRONMENT_KEY) throw new Error('Run `pnpm seed` first: examples/pulseboard/.env.local is missing.');

// A small seeded random generator, so a run can be repeated exactly.
let seed = Number(process.env.SIM_SEED ?? Date.now() % 100000);
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (items) => items[Math.floor(random() * items.length)];

async function call(method, path, body, headers = {}, attempt = 1) {
  let res;
  try {
    res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    // A local Flagsmith can drop a connection under a burst of requests: try again.
    if (attempt >= 4) throw error;
    await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    return call(method, path, body, headers, attempt + 1);
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}
const sdk = (method, path, body) => call(method, path, body, { 'X-Environment-Key': ENVIRONMENT_KEY });

/** One visitor: Flagsmith evaluates them, then they see the plans and maybe click Subscribe. */
async function visit(index, runId, events, tally, window) {
  const identifier = `sim-${runId}-${index}`;
  const traits = {
    country: pick(['IN', 'IN', 'IN', 'US', 'US', 'GB', 'DE', 'BR']),
    plan: random() < 0.85 ? 'free' : 'pro',
    workspace_age_days: Math.floor(random() * 400),
  };
  const answer = await sdk('POST', 'identities/', {
    identifier,
    transient: true,
    traits: Object.entries(traits).map(([trait_key, trait_value]) => ({ trait_key, trait_value, transient: true })),
  });
  const flag = answer.flags.find((item) => item.feature.name === FEATURE);
  const experiment = flag?.metadata?.experiment;
  if (!flag?.enabled || !experiment?.in_experiment) return;
  const variant = flag.variant ?? null;
  // Visits are spread over the experiment's life so far, and every event lands before now,
  // because Flagsmith only analyses events up to the moment it refreshes.
  const seen = window.start + Math.floor(random() * (window.end - window.start));
  const later = (ms) => Math.min(seen + ms, window.end + 25_000);
  // What getExperimentFlag / useExperiment send for this visitor.
  events.push({ event: '$flag_exposure', feature_name: FEATURE, identifier, value: variant, traits, metadata: { experiment_id: experiment.id }, timestamp: seen });
  const bucket = (tally[variant ?? 'none'] ??= { visitors: 0, clicks: 0, help: 0 });
  bucket.visitors++;
  if (random() < (CLICK_RATE[variant] ?? CLICK_RATE.control)) {
    bucket.clicks++;
    const plan = flag.feature_state_value === 'annual_first' ? (random() < 0.6 ? 'annual' : 'monthly') : random() < 0.6 ? 'monthly' : 'annual';
    events.push({ event: 'subscribe_clicked', feature_name: null, identifier, value: plan, traits, metadata: null, timestamp: later(2000 + Math.floor(random() * 20_000)) });
  }
  if (random() < HELP_RATE) {
    bucket.help++;
    events.push({ event: 'help_requested', feature_name: null, identifier, value: null, traits, metadata: null, timestamp: later(1000 + Math.floor(random() * 20_000)) });
  }
}

async function login() {
  const { key } = await call('POST', 'auth/login/', {
    email: process.env.SEED_EMAIL ?? 'demo@pulseboard.local',
    password: process.env.SEED_PASSWORD ?? 'Pulseboard-Demo-2026!',
  });
  return (method, path, body) => call(method, path, body, { Authorization: `Token ${key}` });
}

async function main() {
  const admin = await login();
  const list = await admin('GET', `environments/${ENVIRONMENT_KEY}/experiments/`);
  const experiment = (list.results ?? list).find((x) => x.name === EXPERIMENT && x.status === 'running');
  if (!experiment) throw new Error(`No running experiment called "${EXPERIMENT}". Run \`pnpm seed\`.`);
  const window = { start: Math.max(Date.parse(experiment.started_at ?? '') || 0, Date.now() - 2 * 86_400_000), end: Date.now() - 30_000 };

  if (VISITORS > 0) {
    const runId = Date.now().toString(36);
    console.log(`Sending ${VISITORS} simulated visitors through "${EXPERIMENT}" at ${API}`);
    const events = [];
    const tally = {};
    for (let start = 0; start < VISITORS; start += 10) {
      await Promise.all(Array.from({ length: Math.min(10, VISITORS - start) }, (_, i) => visit(start + i, runId, events, tally, window)));
    }
    for (let start = 0; start < events.length; start += 200) {
      await sdk('POST', `${API.replace(/v1\/?$/, '')}v1/events`, { events: events.slice(start, start + 200) });
    }
    for (const [variant, { visitors, clicks, help }] of Object.entries(tally)) {
      console.log(`  ${variant.padEnd(13)} ${String(visitors).padStart(5)} visitors, ${String(clicks).padStart(4)} clicked Subscribe, ${String(help).padStart(3)} asked for help`);
    }
    const percent = (rate) => `${Math.round(rate * 100)}%`;
    console.log(
      `  sent ${events.length} events (rates assumed: Subscribe ${percent(CLICK_RATE.control)} for control and ${percent(CLICK_RATE.annual_first)} for annual_first; help ${percent(HELP_RATE)} for both)`,
    );
  }

  // Ask Flagsmith to analyse the experiment now rather than on its schedule.
  // It allows a manual refresh every few minutes; if one ran recently, it refreshes on its own.
  for (const what of ['exposures', 'results']) {
    try {
      await admin('POST', `environments/${ENVIRONMENT_KEY}/experiments/${experiment.id}/${what}/refresh/`);
    } catch (error) {
      if (!String(error.message).includes('429')) throw error;
      console.log(`  Flagsmith refreshed the ${what} recently, so it will pick these visits up on its next refresh.`);
    }
  }
  const names = Object.fromEntries((experiment.metrics ?? []).map((m) => [m.metric, m.metric_name]));
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const results = await admin('GET', `environments/${ENVIRONMENT_KEY}/experiments/${experiment.id}/results/`);
    const payload = results?.results?.payload ?? results?.payload ?? null;
    if (payload) {
      printAnalysis(payload, names);
      console.log(`\nOpen the dashboard: ${API.replace(/\/api\/v1\/?$/, '')} → Experiments → ${EXPERIMENT}`);
      return;
    }
  }
  console.log('\nFlagsmith is still working out the results. Open the experiment in the dashboard and click Refresh.');
}

/** Flagsmith's analysis in plain words: each metric's rates, lift, interval and an honest reading. */
function printAnalysis(payload, names) {
  const metrics = payload.metrics ?? payload.metric_results ?? [];
  const pct = (value, digits = 1) => `${value >= 0 ? '+' : '−'}${Math.abs(value * 100).toFixed(digits)}%`;
  console.log('\nFlagsmith says (simulated traffic):');
  for (const metric of metrics) {
    const name = names[metric.metric_id] ?? `metric ${metric.metric_id}`;
    const rates = Object.entries(metric.variants ?? {})
      .map(([variant, { n, sum }]) => `${variant} ${((sum / n) * 100).toFixed(1)}% of ${n}`)
      .join(', ');
    console.log(`  ${name}: ${rates}`);
    for (const [variant, inference] of Object.entries(metric.inference ?? {})) {
      const crosses = inference.ci_low < 0 && inference.ci_high > 0;
      const reading = crosses ? 'the interval crosses zero, so there is not enough traffic to call it' : `the whole interval is ${inference.ci_low > 0 ? 'above' : 'below'} zero`;
      console.log(
        `    ${variant}: lift ${pct(inference.lift)} (interval ${pct(inference.ci_low)} to ${pct(inference.ci_high)}), chance to win ${(inference.chance_to_win * 100).toFixed(1)}%: ${reading}`,
      );
    }
  }
}

main().catch((error) => {
  console.error(`\nSimulation failed: ${error.message}`);
  process.exit(1);
});
