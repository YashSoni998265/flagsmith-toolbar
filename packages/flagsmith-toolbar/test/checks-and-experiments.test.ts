import { describe, expect, it } from 'vitest';
import { closestKey, levenshtein, runSetupChecks, type CheckInput } from '../src/checks';
import { experimentRows, exposureKey, type ExperimentInput } from '../src/experiments';
import type { FlagMap, ToolbarEvent } from '../src/types';

const flags: FlagMap = {
  free_delivery_banner: { enabled: true, value: 'Free delivery', reason: 'TARGETING_MATCH; segment=India customers' },
  pricing_layout: {
    enabled: true,
    value: 'annual_first',
    variant: 'annual_first',
    reason: 'SPLIT; weight=50.0',
    experiment: { id: 1, name: 'Annual plan first', inExperiment: true },
  },
};

const event = (patch: Partial<ToolbarEvent>): ToolbarEvent => ({ id: 1, at: 1000, kind: 'event', name: 'subscribe_clicked', status: 'sent', ...patch });

const checkInput = (patch: Partial<CheckInput> = {}): CheckInput => ({
  serverFlags: flags,
  reads: { free_delivery_banner: 1, pricing_layout: 1 },
  environmentKey: 'U4FTuYgjhhMRLCRJno4NFu',
  loadingState: { isFetching: false, isLoading: false, error: null, source: 'SERVER' },
  identity: 'kabir',
  events: [],
  experiments: [],
  ...patch,
});

const ids = (input: CheckInput) => runSetupChecks(input).map((issue) => issue.id);

describe('levenshtein and closestKey', () => {
  it('measures edit distance', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it('suggests a close flag name, and nothing when none is close', () => {
    expect(closestKey('free_delivery_baner', Object.keys(flags))).toBe('free_delivery_banner');
    expect(closestKey('winter_menu', Object.keys(flags))).toBeNull();
  });
});

describe('runSetupChecks', () => {
  it('finds nothing wrong with a healthy page', () => {
    expect(ids(checkInput())).toEqual([]);
  });

  it('catches a flag the page reads that Flagsmith has never heard of', () => {
    const issues = runSetupChecks(checkInput({ reads: { winter_menu: 1, free_delivery_baner: 1 } }));
    expect(issues.map((issue) => issue.id)).toEqual(['unknown-flag:free_delivery_baner', 'unknown-flag:winter_menu']);
    expect(issues[0]!.detail).toContain('Did you mean "free_delivery_banner"?');
    expect(issues[1]!.level).toBe('problem');
  });

  it("waits for Flagsmith's answer before calling a flag unknown", () => {
    expect(ids(checkInput({ reads: { winter_menu: 1 }, loadingState: { isFetching: true, source: 'NONE' } }))).toEqual([]);
  });

  it('flags a server-side key in the browser', () => {
    expect(ids(checkInput({ environmentKey: 'ser.abc123' }))).toContain('server-key');
  });

  it('notices flags that came from defaults because Flagsmith was unreachable', () => {
    const issues = runSetupChecks(checkInput({ loadingState: { isFetching: false, source: 'DEFAULT_FLAGS', error: new Error('Failed to fetch') } }));
    expect(issues.map((issue) => issue.id)).toContain('not-from-server');
    expect(issues.find((issue) => issue.id === 'not-from-server')!.detail).toContain('Failed to fetch');
  });

  it('explains missing reasons as an old Flagsmith or SDK', () => {
    const noReasons = { a: { enabled: true, value: null }, b: { enabled: false, value: null } };
    expect(ids(checkInput({ serverFlags: noReasons, reads: {} }))).toEqual(['no-reasons']);
  });

  it('waits for Flagsmith before calling reasons missing, while snapshot flags are showing', () => {
    // serverState hydration reports source SERVER while the real request is still in flight.
    const snapshot = { a: { enabled: true, value: null }, b: { enabled: false, value: null } };
    const loadingState = { isLoading: false, isFetching: true, error: null, source: 'SERVER' as const };
    expect(ids(checkInput({ serverFlags: snapshot, reads: {}, loadingState }))).toEqual([]);
  });

  it('warns when events are tracked but enableEvents is off', () => {
    expect(ids(checkInput({ events: [event({ status: 'off' }), event({ status: 'off' })] }))).toEqual(['events-off']);
  });

  it('warns about an experiment exposure that was never recorded', () => {
    const experiments = experimentRows({ flags, reads: { pricing_layout: 0 }, exposures: {}, identity: 'kabir', eventsEnabled: true, now: 10_000 });
    expect(ids(checkInput({ experiments }))).toEqual(['exposure-missing:pricing_layout']);
  });

  it('adds a tip for anonymous visitors, after any real problems', () => {
    expect(ids(checkInput({ identity: null, environmentKey: 'ser.x' }))).toEqual(['server-key', 'anonymous']);
  });
});

describe('experimentRows', () => {
  const input = (patch: Partial<ExperimentInput> = {}): ExperimentInput => ({
    flags,
    reads: { pricing_layout: 1000 },
    exposures: {},
    identity: 'kabir',
    eventsEnabled: true,
    now: 5000,
    ...patch,
  });
  const state = (patch: Partial<ExperimentInput> = {}) => experimentRows(input(patch)).map((row) => row.state);

  it('lists only flags that are in an experiment', () => {
    const rows = experimentRows(input());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ key: 'pricing_layout', name: 'Annual plan first', inExperiment: true, value: 'annual_first' });
  });

  it('is recorded once the page sends an exposure for this user', () => {
    const exposure = event({ kind: 'exposure', name: 'pricing_layout', key: 'pricing_layout', identifier: 'kabir' });
    expect(state({ exposures: { [exposureKey('pricing_layout', 'kabir')]: exposure } })).toEqual(['recorded']);
  });

  it("ignores another user's exposure", () => {
    const exposure = event({ kind: 'exposure', key: 'pricing_layout', identifier: 'someone-else' });
    expect(state({ exposures: { [exposureKey('pricing_layout', 'someone-else')]: exposure } })).toEqual(['missing']);
  });

  it('is held when the toolbar held the exposure back during a preview', () => {
    const exposure = event({ kind: 'exposure', key: 'pricing_layout', identifier: 'kabir', status: 'held' });
    expect(state({ exposures: { [exposureKey('pricing_layout', 'kabir')]: exposure } })).toEqual(['held']);
  });

  it('gives the page a moment before calling the exposure missing', () => {
    expect(state({ now: 1500 })).toEqual(['waiting']);
    expect(state({ now: 5000 })).toEqual(['missing']);
  });

  it('explains the cases where no exposure is expected', () => {
    expect(state({ reads: {} })).toEqual(['not-read']);
    expect(state({ eventsEnabled: false })).toEqual(['events-off']);
    const notEnrolled = { pricing_layout: { ...flags.pricing_layout!, experiment: { id: 1, name: 'Annual plan first', inExperiment: false } } };
    expect(state({ flags: notEnrolled })).toEqual(['not-enrolled']);
    const off = { pricing_layout: { ...flags.pricing_layout!, enabled: false } };
    expect(state({ flags: off })).toEqual(['disabled']);
  });
});

describe('variant keys', () => {
  it('flags an experiment variant without a key, because its exposures cannot be counted', () => {
    const { variant: _ignored, ...unkeyed } = flags.pricing_layout!;
    const issues = runSetupChecks(checkInput({ serverFlags: { ...flags, pricing_layout: unkeyed } }));
    expect(issues.map((issue) => issue.id)).toEqual(['variant-without-key:pricing_layout']);
    expect(issues[0]!.level).toBe('problem');
  });

  it('accepts keyed variants and the control group', () => {
    expect(ids(checkInput())).toEqual([]);
    const control = { ...flags, pricing_layout: { ...flags.pricing_layout!, reason: 'TARGETING_MATCH; segment=experiment-1-rollout', variant: 'control' } };
    expect(ids(checkInput({ serverFlags: control }))).toEqual([]);
  });
});
