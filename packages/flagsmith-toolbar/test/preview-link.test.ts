import { describe, expect, it } from 'vitest';
import { buildPreviewUrl, decodePreview, encodePreview, readPreviewFromUrl, stripPreviewFromUrl, type PreviewState } from '../src/preview-link';

const state: PreviewState = {
  overrides: { new_checkout: { enabled: true }, hero_headline: { value: 'Chai ☕ for everyone' } },
  persona: { name: 'Priya · Pro member · India', traits: { country: 'IN', plan: 'pro', orders: 12 } },
};

describe('preview links', () => {
  it('round-trips the state, including non-ASCII text', () => {
    expect(decodePreview(encodePreview(state))).toEqual(state);
  });

  it('uses only URL-safe characters', () => {
    expect(encodePreview(state)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('adds the preview to the hash and reads it back', () => {
    const url = buildPreviewUrl('http://localhost:5173/pricing?ref=mail', state);
    expect(url.startsWith('http://localhost:5173/pricing?ref=mail#flagsmith-toolbar=')).toBe(true);
    expect(readPreviewFromUrl(url)).toEqual(state);
  });

  it('keeps a hash the app already uses', () => {
    const url = buildPreviewUrl('http://localhost:5173/#section=plans', state);
    expect(url).toContain('#section=plans&flagsmith-toolbar=');
    expect(readPreviewFromUrl(url)).toEqual(state);
    expect(stripPreviewFromUrl(url)).toBe('http://localhost:5173/#section=plans');
  });

  it('removes the preview and the empty hash it leaves', () => {
    expect(stripPreviewFromUrl(buildPreviewUrl('http://localhost:5173/', state))).toBe('http://localhost:5173/');
  });

  it('ignores broken or unknown payloads', () => {
    expect(decodePreview('not-a-preview')).toBeNull();
    expect(readPreviewFromUrl('http://localhost:5173/#flagsmith-toolbar=')).toBeNull();
    expect(readPreviewFromUrl('http://localhost:5173/')).toBeNull();
  });

  it('drops values of the wrong type from a shared link', () => {
    const tampered = Buffer.from(
      JSON.stringify({ v: 1, o: { a: { enabled: 'yes', value: { nested: true } }, b: { enabled: false } }, p: { name: 42 } }),
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(decodePreview(tampered)).toEqual({ overrides: { b: { enabled: false } }, persona: null });
  });
});
