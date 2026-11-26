import type { FlagMap, FlagValue, ToolbarEvent } from './types';

/**
 * Where a user stands in an experiment, as far as this page is concerned.
 *
 * - recorded: the page recorded an exposure, so this visit counts.
 * - held: the page tried to record one, but the toolbar held it back because you are previewing.
 * - waiting: the page just read the flag; give its code a moment to record the exposure.
 * - missing: the page shows a variant but never records the exposure, so the user is never counted.
 * - events-off: the SDK was started without enableEvents, so nothing can be recorded.
 * - not-read: this page doesn't use the flag.
 * - not-enrolled: Flagsmith didn't put this user in the experiment.
 * - disabled: the flag is off for this user, so there is nothing to expose.
 */
export type ExposureState = 'recorded' | 'held' | 'waiting' | 'missing' | 'events-off' | 'not-read' | 'not-enrolled' | 'disabled';

export interface ExperimentRow {
  key: string;
  id: number;
  name: string;
  inExperiment: boolean;
  enabled: boolean;
  value: FlagValue;
  state: ExposureState;
  /** The exposure the page recorded for this user, if any. */
  exposure?: ToolbarEvent;
}

export interface ExperimentInput {
  /** Flags exactly as Flagsmith sent them for the current user. */
  flags: FlagMap;
  reads: Record<string, number>;
  /** The latest exposure per flag and user, keyed by exposureKey(). */
  exposures: Record<string, ToolbarEvent>;
  identity: string | null;
  eventsEnabled: boolean;
  now: number;
  /** How long to wait after a read before calling an exposure missing. */
  graceMs?: number;
}

export const EXPOSURE_GRACE_MS = 1500;

export const exposureKey = (flagKey: string, identity: string | null | undefined) => `${flagKey}|${identity ?? ''}`;

/** The experiments behind the flags on this page, and whether each exposure was recorded. */
export function experimentRows(input: ExperimentInput): ExperimentRow[] {
  const grace = input.graceMs ?? EXPOSURE_GRACE_MS;
  const rows: ExperimentRow[] = [];
  for (const key of Object.keys(input.flags).sort()) {
    const flag = input.flags[key]!;
    if (!flag.experiment) continue;
    const exposure = input.exposures[exposureKey(key, input.identity)];
    let state: ExposureState;
    if (!flag.experiment.inExperiment) state = 'not-enrolled';
    else if (exposure) state = exposure.status === 'held' ? 'held' : exposure.status === 'off' ? 'events-off' : 'recorded';
    else if (!(key in input.reads)) state = 'not-read';
    else if (!input.eventsEnabled) state = 'events-off';
    else if (!flag.enabled) state = 'disabled';
    else if (input.now - input.reads[key]! < grace) state = 'waiting';
    else state = 'missing';
    rows.push({
      key,
      id: flag.experiment.id,
      name: flag.experiment.name,
      inExperiment: flag.experiment.inExperiment,
      enabled: flag.enabled,
      value: flag.value,
      state,
      ...(exposure ? { exposure } : {}),
    });
  }
  return rows;
}
