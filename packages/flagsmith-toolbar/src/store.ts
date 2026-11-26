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
  /** Flag keys the page has read, with the time of the last read. */
  reads: Record<string, number>;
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

export function loadSaved(key: string): SavedState {
  try {
    const raw = window.localStorage.getItem(key);
    const saved: Omit<SavedState, 'tab'> & { tab?: string } = raw ? JSON.parse(raw) : {};
    // Version 0.1 called the experiments tab "events".
    if (saved.tab === 'events') saved.tab = 'experiments';
    if (saved.tab && !TABS.includes(saved.tab as Tab)) delete saved.tab;
    return saved as SavedState;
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
