import { describe, expect, it } from 'vitest';
import { flagGroups, flagType, matchesSearch, type FlagListInput } from '../src/flag-list';
import type { FlagMap } from '../src/types';

describe('flagType', () => {
  it('calls a flag without a value on/off', () => {
    expect(flagType({ value: null })).toBe('onoff');
    expect(flagType({ value: undefined as never })).toBe('onoff');
    expect(flagType({ value: '' })).toBe('onoff');
  });

  it('recognises numbers, including numbers sent as strings', () => {
    expect(flagType({ value: 25 })).toBe('number');
    expect(flagType({ value: 0.5 })).toBe('number');
    expect(flagType({ value: '90' })).toBe('number');
    expect(flagType({ value: ' -3.25 ' })).toBe('number');
  });

  it('does not mistake number-like text for a number', () => {
    expect(flagType({ value: '0x10' })).toBe('text');
    expect(flagType({ value: '1e3' })).toBe('text');
    expect(flagType({ value: '12px' })).toBe('text');
    expect(flagType({ value: Number.NaN })).toBe('text');
  });

  it('recognises JSON objects and arrays', () => {
    expect(flagType({ value: '{"steps": 3}' })).toBe('json');
    expect(flagType({ value: ' ["active_users", "retention"] ' })).toBe('json');
  });

  it('treats other text, broken JSON and JSON scalars as text', () => {
    expect(flagType({ value: 'Welcome back' })).toBe('text');
    expect(flagType({ value: '{not json' })).toBe('text');
    expect(flagType({ value: '"quoted"' })).toBe('text');
    expect(flagType({ value: true })).toBe('text');
  });

  it('calls a multivariate flag a variant, whatever its value looks like', () => {
    expect(flagType({ value: 'annual_first', variant: 'annual_first' })).toBe('variant');
    expect(flagType({ value: '42', variant: 'control' })).toBe('variant');
    expect(flagType({ value: 'x', variant: '' })).toBe('text');
  });
});

describe('flagGroups', () => {
  const flags: FlagMap = {
    seat_limit: { enabled: true, value: 25 },
    ai_insights: { enabled: false, value: null },
    dark_mode: { enabled: false, value: null },
    kpi_cards: { enabled: true, value: '["active_users"]' },
    announcement_bar: { enabled: true, value: 'Funnels now support 10 steps' },
  };
  const input = (patch: Partial<FlagListInput> = {}): FlagListInput => ({
    flags,
    reads: { kpi_cards: 1, ai_insights: 2 },
    overrides: { dark_mode: { enabled: true } },
    filter: 'all',
    search: '',
    ...patch,
  });

  it('puts the flags this page reads first, then every other flag, each sorted', () => {
    expect(flagGroups(input())).toEqual([
      { id: 'page', title: 'On this page', keys: ['ai_insights', 'kpi_cards'] },
      { id: 'other', title: 'Other flags', keys: ['announcement_bar', 'dark_mode', 'seat_limit'] },
    ]);
  });

  it('searches both groups, by key or by value, and hides a group that ends up empty', () => {
    expect(flagGroups(input({ search: 'SEAT' }))).toEqual([{ id: 'other', title: 'Other flags', keys: ['seat_limit'] }]);
    expect(flagGroups(input({ search: 'active_users' }))).toEqual([{ id: 'page', title: 'On this page', keys: ['kpi_cards'] }]);
    expect(flagGroups(input({ search: 'nothing like this' }))).toEqual([]);
  });

  it('shows only "Other flags" while this page has read nothing', () => {
    expect(flagGroups(input({ reads: {} })).map((group) => group.id)).toEqual(['other']);
  });

  it('keeps the "On this page" and "Changed" filters as one plain list', () => {
    expect(flagGroups(input({ filter: 'page' }))).toEqual([{ id: 'all', title: null, keys: ['ai_insights', 'kpi_cards'] }]);
    expect(flagGroups(input({ filter: 'changed' }))).toEqual([{ id: 'all', title: null, keys: ['dark_mode'] }]);
    expect(flagGroups(input({ filter: 'changed', overrides: {} }))).toEqual([]);
  });

  it('matches the search box against keys and values, ignoring case and spaces around it', () => {
    expect(matchesSearch('seat_limit', flags.seat_limit, '  Seat ')).toBe(true);
    expect(matchesSearch('seat_limit', flags.seat_limit, '25')).toBe(true);
    expect(matchesSearch('dark_mode', flags.dark_mode, 'null')).toBe(false);
    expect(matchesSearch('dark_mode', flags.dark_mode, '')).toBe(true);
  });
});
