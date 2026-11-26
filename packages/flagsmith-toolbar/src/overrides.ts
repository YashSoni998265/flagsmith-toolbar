import { OVERRIDE_REASON } from './reasons';
import type { FlagMap, FlagOverride, FlagValue, Overrides } from './types';

/** Flagsmith stores flag keys lower-case with underscores for spaces. */
export function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/ /g, '_');
}

/** Returns the flags the app should see: the real flags with your changes on top. */
export function applyOverrides(flags: FlagMap | null | undefined, overrides: Overrides): FlagMap | null | undefined {
  const keys = Object.keys(overrides);
  if (keys.length === 0) return flags;
  const result: FlagMap = { ...(flags ?? {}) };
  for (const key of keys) {
    const override = overrides[key]!;
    const next = { ...(result[key] ?? { enabled: false, value: null }), reason: OVERRIDE_REASON };
    if (override.enabled !== undefined) next.enabled = override.enabled;
    if (override.value !== undefined) {
      next.value = override.value;
      // A changed value no longer belongs to the variant the user was bucketed into.
      delete next.variant;
    }
    result[key] = next;
  }
  return result;
}

export function withOverride(overrides: Overrides, key: string, patch: FlagOverride): Overrides {
  return { ...overrides, [key]: { ...overrides[key], ...patch } };
}

export function withoutOverride(overrides: Overrides, key: string): Overrides {
  const { [key]: _removed, ...rest } = overrides;
  return rest;
}

/** Keys whose on/off state or value differ between two sets of flags. */
export function changedKeys(before: FlagMap | null | undefined, after: FlagMap | null | undefined): string[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].filter((key) => {
    const a = before?.[key];
    const b = after?.[key];
    return a?.enabled !== b?.enabled || a?.value !== b?.value;
  });
}

/** Parses text typed into a value box, keeping the type of the current value where it can. */
export function parseValueInput(text: string, current: FlagValue): FlagValue {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  if (typeof current === 'number') {
    const number = Number(trimmed);
    return Number.isFinite(number) ? number : text;
  }
  if (typeof current === 'boolean') {
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
  }
  return text;
}

/** How a value is shown in the panel. */
export function formatValue(value: FlagValue | undefined): string {
  if (value === null || value === undefined || value === '') return 'No value';
  return String(value);
}
