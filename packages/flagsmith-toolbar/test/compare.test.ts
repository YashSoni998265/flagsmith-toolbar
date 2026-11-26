import { describe, expect, it, vi } from 'vitest';
import { compareFlags, fetchFlagsFor, flagsMatch, toFlagMap } from '../src/compare';

const item = (name: string, enabled: boolean, value: string | null, extra: Record<string, unknown> = {}) => ({
  enabled,
  feature_state_value: value,
  feature: { id: name.length, name },
  ...extra,
});

function fakeFetch(body: unknown, status = 200) {
  return vi.fn(async (_url: string, _init?: RequestInit) => ({ ok: status < 400, status, json: async () => body }) as Response);
}

describe('toFlagMap', () => {
  it('maps a Flagsmith response the way the JS SDK does', () => {
    const flags = toFlagMap([
      item('Pricing Layout', true, 'annual_first', {
        reason: 'SPLIT; weight=50.0',
        metadata: { experiment: { id: 1, name: 'Annual plan first', in_experiment: true } },
      }),
    ]);
    expect(flags).toEqual({
      pricing_layout: {
        id: 14,
        enabled: true,
        value: 'annual_first',
        reason: 'SPLIT; weight=50.0',
        experiment: { id: 1, name: 'Annual plan first', inExperiment: true },
      },
    });
  });
});

describe('compareFlags', () => {
  it('splits flags into the ones that differ and the ones that match', () => {
    const priya = toFlagMap([item('hero_headline', true, 'Welcome back'), item('dark_mode', false, null), item('new_checkout', false, null)]);
    const arjun = toFlagMap([item('hero_headline', true, 'Fresh chai'), item('dark_mode', false, null), item('new_checkout', true, null)]);
    const result = compareFlags(priya, arjun);
    expect(result.differ.map((row) => row.key)).toEqual(['hero_headline', 'new_checkout']);
    expect(result.same.map((row) => row.key)).toEqual(['dark_mode']);
  });

  it('counts a flag one user doesn\'t have as a difference', () => {
    const result = compareFlags(toFlagMap([item('only_a', true, null)]), {});
    expect(result.differ).toEqual([{ key: 'only_a', a: expect.any(Object), b: undefined }]);
  });

  it('treats an empty value and no value as the same', () => {
    expect(flagsMatch({ enabled: true, value: '' }, { enabled: true, value: null })).toBe(true);
    expect(flagsMatch({ enabled: true, value: 'a' }, { enabled: false, value: 'a' })).toBe(false);
  });
});

describe('fetchFlagsFor', () => {
  const options = { api: 'http://flagsmith.test/api/v1', environmentKey: 'env-key' };

  it('asks for environment flags for an anonymous visitor', async () => {
    const fetch = fakeFetch([item('dark_mode', false, null)]);
    const flags = await fetchFlagsFor(null, { ...options, fetch });
    expect(fetch).toHaveBeenCalledWith('http://flagsmith.test/api/v1/flags/', expect.objectContaining({ headers: { 'X-Environment-Key': 'env-key' } }));
    expect(flags.dark_mode).toMatchObject({ enabled: false });
  });

  it('sends a persona without an identity as a transient user with transient traits', async () => {
    const fetch = fakeFetch({ flags: [item('hero_headline', true, 'Welcome back')] });
    await fetchFlagsFor({ name: 'Priya · Pro member · India', traits: { country: 'IN', plan: 'pro' } }, { ...options, fetch, headers: { 'X-Extra': '1' } });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('http://flagsmith.test/api/v1/identities/');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'X-Environment-Key': 'env-key', 'X-Extra': '1' });
    expect(JSON.parse(String(init?.body))).toEqual({
      identifier: 'toolbar-preview-priya-pro-member-india',
      transient: true,
      traits: [
        { trait_key: 'country', trait_value: 'IN', transient: true },
        { trait_key: 'plan', trait_value: 'pro', transient: true },
      ],
    });
  });

  it('looks up a real identity without changing its stored traits', async () => {
    const fetch = fakeFetch({ flags: [] });
    await fetchFlagsFor({ name: 'Asha', identifier: 'asha-beta-tester' }, { ...options, fetch });
    expect(fetch.mock.calls[0]![0]).toBe('http://flagsmith.test/api/v1/identities/?identifier=asha-beta-tester');
  });

  it('fails clearly when Flagsmith says no', async () => {
    await expect(fetchFlagsFor(null, { ...options, fetch: fakeFetch({}, 403) })).rejects.toThrow('Flagsmith answered 403');
  });
});
