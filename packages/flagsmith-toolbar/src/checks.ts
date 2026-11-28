import type { ExperimentRow } from './experiments';
import type { FlagMap, LoadingStateLike, ToolbarEvent } from './types';

/**
 * problem: something is broken or unsafe.
 * warning: something works differently from what you probably expect.
 * tip: worth knowing, but nothing to fix.
 */
export type IssueLevel = 'problem' | 'warning' | 'tip';

export interface SetupIssue {
  id: string;
  level: IssueLevel;
  title: string;
  detail: string;
  /** A short code fix, when there is one. */
  fix?: string;
}

export interface CheckInput {
  serverFlags: FlagMap;
  /** Flags read on the current page. */
  reads: Record<string, number>;
  /** For each flag read this session, the pages it was read on. */
  seenOn?: Record<string, string[]>;
  environmentKey: string | null;
  loadingState: LoadingStateLike | null | undefined;
  identity: string | null;
  events: ToolbarEvent[];
  experiments: ExperimentRow[];
}

/** Edit distance between two strings, for "did you mean" suggestions. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

/** The existing flag a mistyped key most likely meant, if one is close enough. */
export function closestKey(key: string, candidates: string[]): string | null {
  const limit = Math.max(2, Math.floor(key.length / 4));
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const distance = levenshtein(key, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return bestDistance <= limit ? best : null;
}

const list = (keys: string[]) => keys.map((key) => `"${key}"`).join(', ');

/** Checks the page's Flagsmith setup for common mistakes. Problems come first. */
export function runSetupChecks(input: CheckInput): SetupIssue[] {
  const issues: SetupIssue[] = [];
  const source = input.loadingState?.source;
  const fromServer = source === 'SERVER';
  const flagKeys = Object.keys(input.serverFlags);

  if (input.environmentKey?.startsWith('ser.')) {
    issues.push({
      id: 'server-key',
      level: 'problem',
      title: 'A server-side key is in the browser',
      detail:
        'Server-side keys start with "ser." and are meant for your backend. Anyone can read this one in the page. Use the environment\'s client-side key instead, and rotate this one.',
    });
  }

  if (fromServer && flagKeys.length > 0) {
    // Every flag read this session counts, not only this page's: a typo on a page you
    // visited a minute ago is still a typo.
    const unknown = [...new Set([...Object.keys(input.seenOn ?? {}), ...Object.keys(input.reads)])]
      .filter((key) => !(key in input.serverFlags))
      .sort();
    for (const key of unknown) {
      const guess = closestKey(key, flagKeys);
      const pages = input.seenOn?.[key] ?? [];
      const where = pages.length ? ` (on ${pages.slice(0, 3).join(', ')}${pages.length > 3 ? ', …' : ''})` : '';
      issues.push({
        id: `unknown-flag:${key}`,
        level: 'problem',
        title: `This app reads "${key}"${where}, which isn't in Flagsmith`,
        detail: guess
          ? `There's no flag called "${key}", so it's always off. Did you mean "${guess}"?`
          : `There's no flag called "${key}" in this environment, so it's always off. Create it in Flagsmith, or remove it from the code.`,
      });
    }
  }

  const error = input.loadingState?.error;
  if (!input.loadingState?.isFetching && (error || source === 'CACHE' || source === 'DEFAULT_FLAGS')) {
    const from = source === 'CACHE' ? 'your browser cache' : 'the default flags in your code';
    issues.push({
      id: 'not-from-server',
      level: 'warning',
      title: "These flags didn't come from Flagsmith",
      detail: `The page is using flags from ${from}${error ? ` because Flagsmith couldn't be reached (${error instanceof Error ? error.message : String(error)})` : ''}.`,
    });
  }

  // Flags hydrated from a snapshot (serverState) count as SERVER but carry no reasons; wait for
  // Flagsmith's own answer before saying reasons are missing.
  if (fromServer && !input.loadingState?.isFetching && flagKeys.length > 0 && flagKeys.every((key) => !input.serverFlags[key]!.reason)) {
    issues.push({
      id: 'no-reasons',
      level: 'warning',
      title: "Flagsmith didn't say why flags have their values",
      detail: 'Reasons need Flagsmith 2.295 or newer and @flagsmith/flagsmith 12.6 or newer. Everything else in the toolbar still works.',
      fix: 'npm install @flagsmith/flagsmith@latest',
    });
  }

  const dropped = [...new Set(input.events.filter((event) => event.status === 'off').map((event) => event.name))];
  const uncounted = input.experiments.filter((row) => row.state === 'events-off').map((row) => row.key);
  if (dropped.length > 0 || uncounted.length > 0) {
    issues.push({
      id: 'events-off',
      level: 'warning',
      title: dropped.length ? 'Events are tracked, but never sent' : 'This user is in an experiment that can\'t count them',
      detail: `${dropped.length ? `The page tracked ${list(dropped)}, but` : `This user is in the experiment behind ${list(uncounted)}, but`} Flagsmith was started without enableEvents, so Experimentation never sees ${dropped.length ? 'them' : 'their exposures or conversions'}.`,
      fix: 'flagsmith.init({ environmentID, enableEvents: true })',
    });
  }

  // Flagsmith counts an exposure under the variant's key. A variant without a key arrives
  // with no variant at all, so Flagsmith can't tell which version the user saw.
  for (const key of flagKeys) {
    const flag = input.serverFlags[key]!;
    if (flag.experiment?.inExperiment && flag.reason?.toUpperCase().startsWith('SPLIT') && !flag.variant) {
      issues.push({
        id: `variant-without-key:${key}`,
        level: 'problem',
        title: `"${key}"'s variant has no key, so its results can't be counted`,
        detail: `This user sees "${String(flag.value)}" in "${flag.experiment.name}", but that variant has no key in Flagsmith, so their exposure arrives without a variant. Give every variant of "${key}" a key in Flagsmith.`,
      });
    }
  }

  for (const row of input.experiments.filter((experiment) => experiment.state === 'missing')) {
    issues.push({
      id: `exposure-missing:${row.key}`,
      level: 'warning',
      title: `"${row.key}" is in an experiment, but no exposure was recorded`,
      detail: `This user sees "${String(row.value)}" from "${row.name}", but the page never records that they saw it, so they won't be counted in the results. Read the flag with getExperimentFlag, or useExperiment in React.`,
      fix: `flagsmith.getExperimentFlag('${row.key}')`,
    });
  }

  if (!input.identity) {
    issues.push({
      id: 'anonymous',
      level: 'tip',
      title: 'No user is identified',
      detail: "Segments, percentage splits and experiments only apply to identified users, so an anonymous visitor always gets the defaults. Use View as to test them.",
    });
  }

  const order: Record<IssueLevel, number> = { problem: 0, warning: 1, tip: 2 };
  return issues.sort((a, b) => order[a.level] - order[b.level]);
}
