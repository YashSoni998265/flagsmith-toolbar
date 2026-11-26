import type { FlagMap, FlagValue, ToolbarEvent } from './types';

/**
 * Where a user stands in an experiment, as far as this page is concerned.
 *
 * - recorded: the page recorded an exposure, so this visit counts.
 * - held: the page tried to record one, but the toolbar held it back because you are previewing.
 * - waiting: the page just read the flag; give its code a moment to record the exposure.
 * - missing: the page shows a variant but never records the exposure, so the user is never counted.
 * - previewing: you are previewing, so any exposure would be held back and this visit isn't counted.
 * - events-off: the SDK was started without enableEvents, so nothing can be recorded.
 * - not-read: this page doesn't use the flag.
 * - not-enrolled: Flagsmith didn't put this user in the experiment.
 * - disabled: the flag is off for this user, so there is nothing to expose.
 */
export type ExposureState =
  | 'recorded'
  | 'held'
  | 'previewing'
  | 'waiting'
  | 'missing'
  | 'events-off'
  | 'not-read'
  | 'not-enrolled'
  | 'disabled';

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
  /** The identity these flags were evaluated for. */
  identity: string | null;
  eventsEnabled: boolean;
  /** You are viewing as someone else or have changed a flag, so exposures are held back. */
  previewing?: boolean;
  now: number;
  /** When Flagsmith's flags for this identity arrived; the grace period never starts before it. */
  since?: number;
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
    const readAt = Math.max(input.reads[key] ?? 0, input.since ?? 0);
    let state: ExposureState;
    if (!flag.experiment.inExperiment) state = 'not-enrolled';
    else if (exposure) state = exposure.status === 'sent' ? 'recorded' : exposure.status === 'held' ? 'held' : exposure.status === 'off' ? 'events-off' : 'missing';
    // Checked before "not read": React's useExperiment reads through getAllFlags and skips
    // getExperimentFlag entirely when events are off, so the read is never seen.
    else if (!input.eventsEnabled) state = 'events-off';
    else if (!(key in input.reads)) state = 'not-read';
    else if (input.previewing) state = 'previewing';
    else if (!flag.enabled) state = 'disabled';
    else if (input.now - readAt < grace) state = 'waiting';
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
