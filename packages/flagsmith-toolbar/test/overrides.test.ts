import { describe, expect, it } from 'vitest';
import { applyOverrides, changedKeys, normalizeKey, parseValueInput, withOverride, withoutOverride } from '../src/overrides';
import { OVERRIDE_REASON } from '../src/reasons';
import type { FlagMap } from '../src/types';

const flags: FlagMap = {
  new_checkout: { id: 3, enabled: false, value: null, reason: 'STATIC' },
  pricing_layout: { id: 4, enabled: true, value: 'monthly_first', variant: 'control', reason: 'SPLIT; weight=50.0' },
};

describe('applyOverrides', () => {
  it('returns the same object when nothing is overridden', () => {
    expect(applyOverrides(flags, {})).toBe(flags);
  });

  it('layers changes on top without touching the original flags', () => {
    const result = applyOverrides(flags, { new_checkout: { enabled: true } })!;
    expect(result.new_checkout).toMatchObject({ id: 3, enabled: true, value: null, reason: OVERRIDE_REASON });
    expect(flags.new_checkout!.enabled).toBe(false);
    expect(result.pricing_layout).toBe(flags.pricing_layout);
  });

  it('drops the variant when the value is changed', () => {
    const result = applyOverrides(flags, { pricing_layout: { value: 'annual_first' } })!;
    expect(result.pricing_layout).toMatchObject({ value: 'annual_first', enabled: true });
    expect(result.pricing_layout!.variant).toBeUndefined();
  });

  it('can add a flag the SDK has not loaded yet', () => {
    expect(applyOverrides(null, { brand_new: { enabled: true } })!.brand_new).toMatchObject({ enabled: true, value: null });
  });
});

describe('override helpers', () => {
  it('merges and removes overrides immutably', () => {
    const once = withOverride({}, 'new_checkout', { enabled: true });
    const twice = withOverride(once, 'new_checkout', { value: 'beta' });
    expect(twice).toEqual({ new_checkout: { enabled: true, value: 'beta' } });
    expect(once).toEqual({ new_checkout: { enabled: true } });
    expect(withoutOverride(twice, 'new_checkout')).toEqual({});
  });

  it('lists keys whose state or value changed', () => {
    expect(changedKeys(flags, applyOverrides(flags, { new_checkout: { enabled: true } }))).toEqual(['new_checkout']);
  });

  it('normalises keys the way the SDK does', () => {
    expect(normalizeKey('New Checkout')).toBe('new_checkout');
  });
});

describe('parseValueInput', () => {
  it('keeps the type of the current value', () => {
    expect(parseValueInput('42', 7)).toBe(42);
    expect(parseValueInput('true', false)).toBe(true);
    expect(parseValueInput('hello', 'old')).toBe('hello');
  });

  it('treats an empty box as no value', () => {
    expect(parseValueInput('   ', 'old')).toBeNull();
  });

  it('keeps text when a number cannot be parsed', () => {
    expect(parseValueInput('abc', 7)).toBe('abc');
  });
});
