import { sanitizeOverrides, sanitizePersona } from './preview-link';
import type { FlagMap, Overrides, Persona, ToolbarEvent } from './types';

export type Tab = 'flags' | 'viewas' | 'compare' | 'share' | 'experiments';
export type FlagFilter = 'all' | 'page' | 'changed';

const TABS: Tab[] = ['flags', 'viewas', 'compare', 'share', 'experiments'];

/** Who the Compare tab compares: "page" (what you see now), "anonymous", or "persona:<index>". */
export type CompareSubject = string;

export interface CompareResult {
  a: FlagMap;
  b: FlagMap;
  at: number;
}

export interface ToolbarState {
  open: boolean;
  tab: Tab;
  filter: FlagFilter;
  search: string;
  expanded: string | null;
  /** Flags exactly as Flagsmith sent them, before your changes. */
  serverFlags: FlagMap;
  /** The page the app is showing, as pageKey() names it. */
  page: string;
  /** Flag keys read on the current page, with the time of the first read there. Starts over on every page change. */
  reads: Record<string, number>;
  /** For each flag, the pages it was read on this session, in the order they were seen. Not saved. */
  seenOn: Record<string, string[]>;
  overrides: Overrides;
  persona: Persona | null;
  personaStatus: 'idle' | 'loading' | 'error';
  personaError: string | null;
  events: ToolbarEvent[];
  /** The latest exposure per flag and user, keyed by exposureKey(). */
  exposures: Record<string, ToolbarEvent>;
  welcomeDismissed: boolean;
  /** The page was opened from a shared preview link. */
  sharedPreview: boolean;
  /** The setup check list is open. */
  setupOpen: boolean;
  /** Flags whose value changed in Flagsmith on the last refresh, with the time it was noticed. */
  changedInFlagsmith: Record<string, number>;
  refreshStatus: 'idle' | 'loading' | 'updated' | 'unchanged' | 'error';
  compareA: CompareSubject;
  compareB: CompareSubject;
  compareStatus: 'idle' | 'loading' | 'done' | 'error';
  compareError: string | null;
  compareResult: CompareResult | null;
  /** Bumped by a timer so time-based checks (like a missing exposure) update on screen. */
  clock: number;
}

type Listener = () => void;

/** A minimal observable store for the toolbar's state. */
export class Store<T extends object> {
  private state: T;
  private readonly listeners = new Set<Listener>();

  constructor(initial: T) {
    this.state = initial;
  }

  get(): T {
    return this.state;
  }

  set(patch: Partial<T> | ((state: T) => Partial<T>)): void {
    const next = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

/** The parts of the state that survive a page reload. */
export interface SavedState {
  overrides?: Overrides;
  persona?: Persona | null;
  welcomeDismissed?: boolean;
  open?: boolean;
  tab?: Tab;
}

/**
 * Turns whatever is in storage into valid saved state. Storage can hold anything
 * (an old version, a hand edit, another app's data), and the toolbar must never
 * break the page because of it.
 */
export function sanitizeSaved(raw: unknown): SavedState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const input = raw as Record<string, unknown>;
  const saved: SavedState = {};
  if ('overrides' in input) saved.overrides = sanitizeOverrides(input.overrides);
  if ('persona' in input) saved.persona = sanitizePersona(input.persona);
  if (typeof input.welcomeDismissed === 'boolean') saved.welcomeDismissed = input.welcomeDismissed;
  if (typeof input.open === 'boolean') saved.open = input.open;
  // Version 0.1 called the experiments tab "events".
  const tab = input.tab === 'events' ? 'experiments' : input.tab;
  if (typeof tab === 'string' && TABS.includes(tab as Tab)) saved.tab = tab as Tab;
  return saved;
}

export function loadSaved(key: string): SavedState {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? sanitizeSaved(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function save(key: string, value: SavedState): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked (private mode). The toolbar still works without it.
  }
}
