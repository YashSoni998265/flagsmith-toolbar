import { personaContext } from './personas';
import type { FlagMap, FlagValue, Persona, ToolbarFlag } from './types';

/** One flag in a Flagsmith flags or identities response. */
export interface FlagResponseItem {
  enabled: boolean;
  feature_state_value: FlagValue;
  variant?: string;
  reason?: string;
  feature: { id: number; name: string };
  metadata?: { experiment?: { id: number; name: string; in_experiment: boolean } } | null;
}

/** Turns a Flagsmith response into the same shape the JS SDK keeps in `flagsmith.flags`. */
export function toFlagMap(items: FlagResponseItem[] | null | undefined): FlagMap {
  const flags: FlagMap = {};
  for (const item of items ?? []) {
    const experiment = item.metadata?.experiment;
    flags[item.feature.name.toLowerCase().replace(/ /g, '_')] = {
      id: item.feature.id,
      enabled: item.enabled,
      value: item.feature_state_value,
      ...(item.variant ? { variant: item.variant } : {}),
      ...(item.reason ? { reason: item.reason } : {}),
      ...(experiment ? { experiment: { id: experiment.id, name: experiment.name, inExperiment: Boolean(experiment.in_experiment) } } : {}),
    };
  }
  return flags;
}

export interface FetchFlagsOptions {
  /** The SDK's API URL, e.g. "https://flagsmith.example.com/api/v1/". */
  api: string;
  environmentKey: string;
  /** Extra headers the app passes to the SDK, if any. */
  headers?: Record<string, string> | null;
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
}

/**
 * Asks Flagsmith for one user's flags without touching the app's own SDK.
 *
 * `null` means an anonymous visitor (environment flags). A persona is sent the
 * same way "View as" sends it: a real identity when it has an identifier, a
 * transient one otherwise, and its traits are always transient. So Flagsmith
 * stores nothing new.
 */
export async function fetchFlagsFor(persona: Persona | null, options: FetchFlagsOptions): Promise<FlagMap> {
  const api = options.api.endsWith('/') ? options.api : `${options.api}/`;
  const doFetch = options.fetch ?? ((url: string, init?: RequestInit) => fetch(url, init));
  const headers: Record<string, string> = { 'X-Environment-Key': options.environmentKey, ...(options.headers ?? {}) };

  let response: Response;
  if (!persona) {
    response = await doFetch(`${api}flags/`, { headers, cache: 'no-cache' });
  } else {
    const identity = personaContext({}, persona).identity ?? {};
    const traits = Object.entries(identity.traits ?? {}).map(([trait_key, trait]) => ({
      trait_key,
      trait_value: trait?.value,
      transient: true,
    }));
    if (traits.length === 0 && persona.identifier) {
      response = await doFetch(`${api}identities/?identifier=${encodeURIComponent(persona.identifier)}`, { headers, cache: 'no-cache' });
    } else {
      response = await doFetch(`${api}identities/`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ identifier: identity.identifier, ...(identity.transient ? { transient: true } : {}), traits }),
        cache: 'no-cache',
      });
    }
  }
  if (!response.ok) throw new Error(`Flagsmith answered ${response.status}`);
  const data = (await response.json()) as FlagResponseItem[] | { flags?: FlagResponseItem[] };
  return toFlagMap(Array.isArray(data) ? data : data.flags);
}

export interface CompareRow {
  key: string;
  a: ToolbarFlag | undefined;
  b: ToolbarFlag | undefined;
}

export interface Comparison {
  /** Flags where the two users see a different state or value. */
  differ: CompareRow[];
  /** Flags both users see the same way, even if for different reasons. */
  same: CompareRow[];
}

const valueOf = (flag: ToolbarFlag | undefined) => (flag?.value === undefined || flag.value === '' ? null : flag.value);

export function flagsMatch(a: ToolbarFlag | undefined, b: ToolbarFlag | undefined): boolean {
  if (!a || !b) return a === b;
  return a.enabled === b.enabled && valueOf(a) === valueOf(b);
}

/** Compares what two users get from Flagsmith, flag by flag. */
export function compareFlags(a: FlagMap, b: FlagMap): Comparison {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const comparison: Comparison = { differ: [], same: [] };
  for (const key of keys) {
    const row = { key, a: a[key], b: b[key] };
    (flagsMatch(row.a, row.b) ? comparison.same : comparison.differ).push(row);
  }
  return comparison;
}
