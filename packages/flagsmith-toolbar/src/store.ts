import type { FlagMap, Overrides, Persona, ToolbarEvent } from './types';

export type Tab = 'flags' | 'viewas' | 'share' | 'events';
export type FlagFilter = 'all' | 'page' | 'changed';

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
  welcomeDismissed: boolean;
  /** The page was opened from a shared preview link. */
  sharedPreview: boolean;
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
    return raw ? (JSON.parse(raw) as SavedState) : {};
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
