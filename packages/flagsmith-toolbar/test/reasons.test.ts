import { describe, expect, it } from 'vitest';
import { explainReason, formatWeight, OVERRIDE_REASON, parseReason } from '../src/reasons';

describe('parseReason', () => {
  it('splits the code from its parameters', () => {
    expect(parseReason('TARGETING_MATCH; segment=Pro members')).toEqual({
      code: 'TARGETING_MATCH',
      params: { segment: 'Pro members' },
    });
  });

  it('handles a missing reason', () => {
    expect(parseReason(undefined)).toEqual({ code: '', params: {} });
  });
});

describe('formatWeight', () => {
  it('formats Flagsmith split weights as percentages', () => {
    expect(formatWeight('50.0')).toBe('50%');
    expect(formatWeight('33.3333')).toBe('33.3%');
    expect(formatWeight(undefined)).toBe('');
  });
});

describe('explainReason', () => {
  // These are the exact strings Flagsmith 2.295 returned for the demo project.
  it.each([
    ['STATIC', 'static', 'No targeting'],
    ['DEFAULT', 'default', 'No rule matched'],
    ['TARGETING_MATCH; segment=Pro members', 'segment', 'Segment: Pro members'],
    ['TARGETING_MATCH; segment=identity_overrides', 'identity', 'Set for this user'],
    ['SPLIT; weight=50.0', 'split', 'Split test: 50% bucket'],
    [OVERRIDE_REASON, 'override', 'Changed by you'],
    ['ERROR; code=CIRCULAR_DEPENDENCY', 'error', 'Evaluation error'],
  ])('explains %s', (raw, kind, label) => {
    const explanation = explainReason(raw);
    expect(explanation.kind).toBe(kind);
    expect(explanation.label).toBe(label);
    expect(explanation.detail.length).toBeGreaterThan(10);
  });

  it('says when no reason was sent', () => {
    expect(explainReason(undefined).kind).toBe('missing');
  });

  it('passes unknown reasons through', () => {
    expect(explainReason('SOMETHING_NEW')).toMatchObject({ kind: 'other', label: 'SOMETHING_NEW' });
  });
});

describe('experiment reasons', () => {
  it("explains Flagsmith's hidden experiment segment as the control group", async () => {
    const { explainReason } = await import('../src/reasons');
    expect(explainReason('TARGETING_MATCH; segment=experiment-1-rollout')).toMatchObject({ kind: 'experiment', label: 'Experiment: control group' });
    expect(explainReason('TARGETING_MATCH; segment=experiment fans')).toMatchObject({ kind: 'segment', label: 'Segment: experiment fans' });
  });
});
