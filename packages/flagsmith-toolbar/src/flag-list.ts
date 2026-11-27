import type { FlagMap, Overrides, ToolbarFlag } from './types';

/** What kind of flag this is, judged from what Flagsmith sent. */
export type FlagType = 'onoff' | 'number' | 'json' | 'text' | 'variant';

export const FLAG_TYPE_LABELS: Record<FlagType, string> = {
  onoff: 'On/off',
  number: 'Number',
  json: 'JSON',
  text: 'Text',
  variant: 'Variant',
};

const NUMERIC = /^-?\d+(\.\d+)?$/;

/**
 * - variant: a multivariate flag (Flagsmith says which variant this user got).
 * - onoff: no value, only on or off.
 * - number: a number, or a string that is one ("25").
 * - json: a string holding a JSON object or array.
 * - text: anything else. Boolean values are rare in Flagsmith and read as text ("true").
 */
export function flagType(flag: Pick<ToolbarFlag, 'value' | 'variant'>): FlagType {
  if (typeof flag.variant === 'string' && flag.variant !== '') return 'variant';
  const { value } = flag;
  if (value === null || value === undefined || value === '') return 'onoff';
  if (typeof value === 'number') return Number.isFinite(value) ? 'number' : 'text';
  if (typeof value !== 'string') return 'text';
  const trimmed = value.trim();
  if (NUMERIC.test(trimmed)) return 'number';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === 'object') return 'json';
    } catch {
      // Not JSON after all: plain text that starts with a bracket.
    }
  }
  return 'text';
}

export interface FlagGroup {
  id: 'page' | 'other' | 'all';
  /** Shown above the group. Null when the list isn't split into groups. */
  title: string | null;
  keys: string[];
}

export interface FlagListInput {
  flags: FlagMap;
  /** Flags read on the current page. */
  reads: Record<string, number>;
  overrides: Overrides;
  filter: 'all' | 'page' | 'changed';
  search: string;
}

/** Whether a flag matches the search box: by key or by value. */
export function matchesSearch(key: string, flag: ToolbarFlag | undefined, search: string): boolean {
  const query = search.trim().toLowerCase();
  return !query || key.toLowerCase().includes(query) || String(flag?.value ?? '').toLowerCase().includes(query);
}

/**
 * The flags to list, in groups. With the "All" filter, flags this page reads come first
 * and every other flag after them, each group sorted by key. The other filters show one
 * plain list. Empty groups are left out.
 */
export function flagGroups(input: FlagListInput): FlagGroup[] {
  const keys = Object.keys(input.flags)
    .filter((key) => matchesSearch(key, input.flags[key], input.search))
    .sort();
  if (input.filter === 'page') return nonEmpty([{ id: 'all', title: null, keys: keys.filter((key) => key in input.reads) }]);
  if (input.filter === 'changed') return nonEmpty([{ id: 'all', title: null, keys: keys.filter((key) => key in input.overrides) }]);
  return nonEmpty([
    { id: 'page', title: 'On this page', keys: keys.filter((key) => key in input.reads) },
    { id: 'other', title: 'Other flags', keys: keys.filter((key) => !(key in input.reads)) },
  ]);
}

const nonEmpty = (groups: FlagGroup[]) => groups.filter((group) => group.keys.length > 0);
