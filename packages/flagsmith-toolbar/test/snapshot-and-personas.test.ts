import { describe, expect, it } from 'vitest';
import { parseHotkey } from '../src/controller';
import { applyOverrides } from '../src/overrides';
import { parseTraits, personaContext, slugify } from '../src/personas';
import { buildBugReport } from '../src/snapshot';
import type { FlagMap } from '../src/types';

describe('buildBugReport', () => {
  const serverFlags: FlagMap = {
    new_checkout: { enabled: false, value: null, reason: 'STATIC' },
    hero_headline: { enabled: true, value: 'Chai | fast', reason: 'TARGETING_MATCH; segment=Pro members' },
  };
  const overrides = { new_checkout: { enabled: true } };
  const report = buildBugReport({
    url: 'http://localhost:5173/',
    apiUrl: 'http://localhost:8100/api/v1/',
    environmentKey: 'abc123',
    persona: { name: 'Priya', traits: { country: 'IN' } },
    flags: applyOverrides(serverFlags, overrides)!,
    serverFlags,
    overrides,
    usedOnPage: ['hero_headline'],
    takenAt: new Date('2026-11-26T10:00:00Z'),
  });

  it('describes the page, the user and the changes', () => {
    expect(report).toContain('- **User:** Priya (country=IN)');
    expect(report).toContain('- **Changed in the toolbar:** `new_checkout`');
    expect(report).toContain('environment `abc123`');
  });

  it('lists flags used on the page first, with reasons and the real value of changed flags', () => {
    const rows = report.split('\n').filter((line) => line.startsWith('| `'));
    expect(rows[0]).toContain('`hero_headline`');
    expect(rows[0]).toContain('Segment: Pro members');
    expect(rows[1]).toContain('Changed by you (Flagsmith: off, No value)');
  });

  it('escapes pipes so the table stays intact', () => {
    expect(report).toContain('Chai \\| fast');
  });
});

describe('personas', () => {
  const base = { environment: { apiKey: 'env' }, identity: null };

  it('previews a user without an identity as transient, with transient traits', () => {
    expect(personaContext(base, { name: 'Priya · Pro', traits: { plan: 'pro' } })).toEqual({
      environment: { apiKey: 'env' },
      identity: { identifier: 'toolbar-preview-priya-pro', transient: true, traits: { plan: { value: 'pro', transient: true } } },
    });
  });

  it('uses a real identity as-is, so its overrides apply', () => {
    const context = personaContext(base, { name: 'Asha', identifier: 'asha-beta-tester' });
    expect(context.identity).toEqual({ identifier: 'asha-beta-tester', traits: {} });
  });

  it('parses typed traits and keeps numbers and booleans', () => {
    expect(parseTraits('country=IN\norders = 12\nbeta=true\n\nbad line\n=nokey')).toEqual({ country: 'IN', orders: 12, beta: true });
  });

  it('makes safe identifiers', () => {
    expect(slugify('Priya · Pro member · India')).toBe('priya-pro-member-india');
    expect(slugify('···')).toBe('user');
  });
});

describe('parseHotkey', () => {
  it('reads modifiers and the key', () => {
    expect(parseHotkey('Shift+F')).toEqual({ key: 'f', shift: true, alt: false, ctrl: false, meta: false });
    expect(parseHotkey('cmd+option+k')).toEqual({ key: 'k', shift: false, alt: true, ctrl: false, meta: true });
  });
});

describe('sanitizeSaved', () => {
  it('keeps valid saved state and drops anything malformed', async () => {
    const { sanitizeSaved } = await import('../src/store');
    expect(sanitizeSaved({ overrides: 'oops', persona: 42, tab: 'nope', open: 'yes' })).toEqual({ overrides: {}, persona: null });
    expect(sanitizeSaved(null)).toEqual({});
    expect(sanitizeSaved([1, 2])).toEqual({});
    expect(
      sanitizeSaved({
        overrides: { new_checkout: { enabled: true }, bad: { enabled: 'x' } },
        persona: { name: 'Priya', traits: { country: 'IN', nested: { no: 1 } } },
        welcomeDismissed: true,
        open: false,
        tab: 'viewas',
      }),
    ).toEqual({
      overrides: { new_checkout: { enabled: true } },
      persona: { name: 'Priya', traits: { country: 'IN' } },
      welcomeDismissed: true,
      open: false,
      tab: 'viewas',
    });
  });

  it('moves the old "events" tab to "experiments"', async () => {
    const { sanitizeSaved } = await import('../src/store');
    expect(sanitizeSaved({ tab: 'events' })).toEqual({ tab: 'experiments' });
  });
});
