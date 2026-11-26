import type { FlagValue, Overrides, Persona, TraitValue } from './types';

/** The URL hash parameter that carries a shared preview. */
export const PREVIEW_PARAM = 'flagsmith-toolbar';

export interface PreviewState {
  overrides: Overrides;
  persona: Persona | null;
}

const PREVIEW_PATTERN = new RegExp(`(^|&)${PREVIEW_PARAM}=([A-Za-z0-9_-]+)`);

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

const isFlagValue = (value: unknown): value is FlagValue =>
  value === null || ['string', 'number', 'boolean'].includes(typeof value);
const isTraitValue = (value: unknown): value is TraitValue => ['string', 'number', 'boolean'].includes(typeof value);

/** Keeps only well-formed changes from untrusted input (a link or saved state). */
export function sanitizeOverrides(input: unknown): Overrides {
  const overrides: Overrides = {};
  if (!input || typeof input !== 'object') return overrides;
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') continue;
    const { enabled, value } = raw as Record<string, unknown>;
    const override: Overrides[string] = {};
    if (typeof enabled === 'boolean') override.enabled = enabled;
    if (value !== undefined && isFlagValue(value)) override.value = value;
    if (Object.keys(override).length) overrides[key] = override;
  }
  return overrides;
}

/** Keeps only a well-formed persona from untrusted input. */
export function sanitizePersona(input: unknown): Persona | null {
  if (!input || typeof input !== 'object') return null;
  const { name, description, identifier, traits } = input as Record<string, unknown>;
  if (typeof name !== 'string' || !name) return null;
  const persona: Persona = { name };
  if (typeof description === 'string') persona.description = description;
  if (typeof identifier === 'string' && identifier) persona.identifier = identifier;
  if (traits && typeof traits === 'object') {
    persona.traits = Object.fromEntries(
      Object.entries(traits as Record<string, unknown>).filter((entry): entry is [string, TraitValue] =>
        isTraitValue(entry[1]),
      ),
    );
  }
  return persona;
}

export function encodePreview(state: PreviewState): string {
  return toBase64Url(JSON.stringify({ v: 1, o: state.overrides, p: state.persona ?? null }));
}

export function decodePreview(payload: string): PreviewState | null {
  try {
    const data = JSON.parse(fromBase64Url(payload));
    if (!data || data.v !== 1) return null;
    return { overrides: sanitizeOverrides(data.o), persona: sanitizePersona(data.p) };
  } catch {
    return null;
  }
}

/** Adds the preview to the URL hash, keeping any hash the app already uses. */
export function buildPreviewUrl(href: string, state: PreviewState): string {
  const url = new URL(href);
  const existing = url.hash.replace(/^#/, '').replace(PREVIEW_PATTERN, '').replace(/^&/, '');
  const preview = `${PREVIEW_PARAM}=${encodePreview(state)}`;
  url.hash = existing ? `${existing}&${preview}` : preview;
  return url.toString();
}

export function readPreviewFromUrl(href: string): PreviewState | null {
  const match = new URL(href).hash.replace(/^#/, '').match(PREVIEW_PATTERN);
  return match ? decodePreview(match[2]!) : null;
}

/** Removes the preview from the URL hash once it has been read. */
export function stripPreviewFromUrl(href: string): string {
  const url = new URL(href);
  url.hash = url.hash.replace(/^#/, '').replace(PREVIEW_PATTERN, '').replace(/^&/, '');
  return url.toString().replace(/#$/, '');
}
