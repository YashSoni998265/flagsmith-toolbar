import { instrument, type Instrumentation } from './instrument';
import { applyOverrides, changedKeys, withOverride, withoutOverride } from './overrides';
import { cloneContext, personaContext } from './personas';
import { buildPreviewUrl, readPreviewFromUrl, stripPreviewFromUrl } from './preview-link';
import { buildBugReport } from './snapshot';
import { loadSaved, save, Store, type FlagFilter, type Tab, type ToolbarState } from './store';
import type { EvaluationContextLike, FlagMap, FlagOverride, FlagValue, FlagsmithLike, Overrides, Persona, ToolbarOptions } from './types';
import { mountUI } from './ui/mount';

const MAX_EVENTS = 50;

export interface ConnectionInfo {
  apiUrl: string | null;
  host: string | null;
  selfHosted: boolean;
  environmentKey: string | null;
}

export interface Hotkey {
  key: string;
  shift: boolean;
  alt: boolean;
  ctrl: boolean;
  meta: boolean;
}

export function parseHotkey(spec: string): Hotkey {
  const parts = spec.toLowerCase().split('+').map((part) => part.trim()).filter(Boolean);
  const key = parts.pop() ?? '';
  return {
    key,
    shift: parts.includes('shift'),
    alt: parts.includes('alt') || parts.includes('option'),
    ctrl: parts.includes('ctrl') || parts.includes('control'),
    meta: parts.includes('meta') || parts.includes('cmd'),
  };
}

export function formatHotkey(spec: string): string {
  return spec
    .split('+')
    .map((part) => part.trim())
    .map((part) => (part.length === 1 ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join('+');
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export class ToolbarController {
  readonly store: Store<ToolbarState>;
  readonly options: ToolbarOptions & {
    hotkey: string;
    position: 'right' | 'left';
    storageKey: string;
    layout: 'overlay' | 'push';
  };
  private readonly instrumentation: Instrumentation;
  /** The app's own evaluation context, kept while previewing as someone else. */
  private appContext: EvaluationContextLike | null = null;
  private pendingReads: Record<string, number> = {};
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private eventId = 0;
  private readonly cleanups: Array<() => void> = [];
  private destroyed = false;

  constructor(
    readonly flagsmith: FlagsmithLike,
    options: ToolbarOptions = {},
  ) {
    this.options = { hotkey: 'shift+f', position: 'right', storageKey: 'flagsmith-toolbar', layout: 'overlay', ...options };
    const saved = loadSaved(this.options.storageKey);

    // A shared preview link wins over what was saved, then leaves the URL clean.
    const shared = readPreviewFromUrl(window.location.href);
    if (shared) window.history.replaceState(window.history.state, '', stripPreviewFromUrl(window.location.href));

    this.store = new Store<ToolbarState>({
      open: shared ? true : (options.open ?? saved.open ?? false),
      tab: saved.tab ?? 'flags',
      filter: 'all',
      search: '',
      expanded: null,
      serverFlags: {},
      reads: {},
      overrides: shared ? shared.overrides : (saved.overrides ?? {}),
      persona: shared ? shared.persona : (saved.persona ?? null),
      personaStatus: 'idle',
      personaError: null,
      events: [],
      welcomeDismissed: saved.welcomeDismissed ?? false,
      sharedPreview: Boolean(shared),
    });

    this.instrumentation = instrument(flagsmith, {
      onServerFlags: (flags) => this.store.set({ serverFlags: { ...flags } }),
      onRead: (key) => this.recordRead(key),
      onEvent: (event) =>
        this.store.set((state) => ({
          events: [{ ...event, id: ++this.eventId, at: Date.now() }, ...state.events].slice(0, MAX_EVENTS),
        })),
    });
    this.instrumentation.setOverrides(this.store.get().overrides);
    this.store.set({ serverFlags: { ...this.instrumentation.serverFlags() } });
    this.cleanups.push(this.store.subscribe(() => this.scheduleSave()));
  }

  start(): void {
    const mount = () => {
      if (this.destroyed) return;
      const ui = mountUI(this);
      this.cleanups.push(ui.unmount);
    };
    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount, { once: true });
    this.cleanups.push(this.listenForHotkey());

    // A persona saved from last time (or from a shared link) is applied once the SDK is ready.
    const persona = this.store.get().persona;
    if (persona) {
      void this.whenInitialised().then((ready) => {
        if (ready && !this.destroyed) void this.applyPersona(persona);
      });
    }
  }

  // Panel ------------------------------------------------------------------

  open(): void {
    this.store.set({ open: true });
  }

  close(): void {
    this.store.set({ open: false });
  }

  toggle(): void {
    this.store.set((state) => ({ open: !state.open }));
  }

  setTab(tab: Tab): void {
    this.store.set({ tab });
  }

  setFilter(filter: FlagFilter): void {
    this.store.set({ filter });
  }

  setSearch(search: string): void {
    this.store.set({ search });
  }

  toggleExpanded(key: string): void {
    this.store.set((state) => ({ expanded: state.expanded === key ? null : key }));
  }

  dismissWelcome(): void {
    this.store.set({ welcomeDismissed: true });
  }

  // Flags ------------------------------------------------------------------

  /** The flags the app sees right now: Flagsmith's flags with your changes on top. */
  effectiveFlags(): FlagMap {
    const { serverFlags, overrides } = this.store.get();
    return applyOverrides(serverFlags, overrides) ?? {};
  }

  usedOnPage(): string[] {
    return Object.keys(this.store.get().reads);
  }

  setEnabled(key: string, enabled: boolean): void {
    this.changeFlag(key, { enabled });
  }

  setValue(key: string, value: FlagValue): void {
    this.changeFlag(key, { value });
  }

  resetFlag(key: string): void {
    this.updateOverrides(withoutOverride(this.store.get().overrides, key));
  }

  resetAll(): void {
    this.updateOverrides({});
  }

  /** Leaves preview mode: your changes are cleared and you see the page as yourself again. */
  async exitPreview(): Promise<void> {
    this.resetAll();
    this.store.set({ sharedPreview: false });
    if (this.store.get().persona) await this.backToMe();
  }

  private changeFlag(key: string, patch: FlagOverride): void {
    const { overrides, serverFlags } = this.store.get();
    const next = { ...overrides[key], ...patch };
    const real = serverFlags[key];
    // Flipping a flag back to what Flagsmith says removes the change instead of keeping a no-op.
    const matchesFlagsmith =
      real !== undefined &&
      (next.enabled === undefined || next.enabled === real.enabled) &&
      (next.value === undefined || next.value === real.value);
    this.updateOverrides(matchesFlagsmith ? withoutOverride(overrides, key) : withOverride(overrides, key, patch));
  }

  private updateOverrides(next: Overrides): void {
    const before = this.effectiveFlags();
    this.instrumentation.setOverrides(next);
    this.store.set({ overrides: next });
    this.instrumentation.notifyApp(changedKeys(before, this.effectiveFlags()));
  }

  // View as ----------------------------------------------------------------

  async viewAs(persona: Persona): Promise<void> {
    await this.applyPersona(persona);
  }

  async backToMe(): Promise<void> {
    const context = this.appContext;
    this.store.set({ persona: null, personaStatus: 'loading', personaError: null });
    try {
      if (context) await this.flagsmith.setContext(context);
      this.appContext = null;
      this.store.set({ personaStatus: 'idle' });
    } catch (error) {
      this.store.set({ personaStatus: 'error', personaError: errorMessage(error) });
    }
  }

  private async applyPersona(persona: Persona): Promise<void> {
    if (!this.appContext) this.appContext = cloneContext(this.flagsmith.getContext());
    this.store.set({ persona, personaStatus: 'loading', personaError: null });
    try {
      await this.flagsmith.setContext(personaContext(this.appContext, persona));
      this.store.set({ personaStatus: 'idle' });
    } catch (error) {
      this.store.set({ personaStatus: 'error', personaError: `Flagsmith could not evaluate this user: ${errorMessage(error)}` });
    }
  }

  // Share ------------------------------------------------------------------

  previewUrl(): string {
    const { overrides, persona } = this.store.get();
    return buildPreviewUrl(window.location.href, { overrides, persona });
  }

  bugReport(): string {
    const { serverFlags, overrides, persona } = this.store.get();
    const connection = this.connection();
    return buildBugReport({
      url: window.location.href,
      apiUrl: connection.apiUrl,
      environmentKey: connection.environmentKey,
      persona,
      identity: this.flagsmith.identity ?? null,
      flags: this.effectiveFlags(),
      serverFlags,
      overrides,
      usedOnPage: this.usedOnPage(),
      takenAt: new Date(),
    });
  }

  connection(): ConnectionInfo {
    const apiUrl = this.flagsmith.api ?? null;
    let host: string | null = null;
    let selfHosted = false;
    if (apiUrl) {
      try {
        const url = new URL(apiUrl);
        host = url.host;
        selfHosted = !/(^|\.)flagsmith\.com$/i.test(url.hostname);
      } catch {
        // Not a valid URL; show what we have.
      }
    }
    const environmentKey = this.flagsmith.getContext?.()?.environment?.apiKey ?? null;
    return { apiUrl, host, selfHosted, environmentKey };
  }

  /** A link to the flag in the Flagsmith dashboard, when dashboardUrl and projectId are set. */
  dashboardLink(key: string): string | null {
    const { dashboardUrl, projectId } = this.options;
    const id = this.store.get().serverFlags[key]?.id;
    const environmentKey = this.connection().environmentKey;
    if (!dashboardUrl || projectId === undefined || projectId === '' || !id || !environmentKey) return null;
    return `${dashboardUrl.replace(/\/$/, '')}/project/${projectId}/environment/${environmentKey}/features?feature=${id}`;
  }

  // Lifecycle --------------------------------------------------------------

  destroy(): void {
    this.destroyed = true;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.instrumentation.restore();
  }

  private recordRead(key: string): void {
    if (key in this.store.get().reads || key in this.pendingReads) return;
    const first = Object.keys(this.pendingReads).length === 0;
    this.pendingReads[key] = Date.now();
    // Batched into one update per render: the app may read many flags in a single pass.
    if (first) {
      queueMicrotask(() => {
        if (this.destroyed) return;
        const pending = this.pendingReads;
        this.pendingReads = {};
        this.store.set((state) => ({ reads: { ...state.reads, ...pending } }));
      });
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      const { overrides, persona, welcomeDismissed, open, tab } = this.store.get();
      save(this.options.storageKey, { overrides, persona, welcomeDismissed, open, tab });
    }, 200);
  }

  private whenInitialised(timeoutMs = 20000): Promise<boolean> {
    return new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        if (this.flagsmith.initialised) resolve(true);
        else if (this.destroyed || Date.now() - started > timeoutMs) resolve(false);
        else setTimeout(check, 100);
      };
      check();
    });
  }

  private listenForHotkey(): () => void {
    const hotkey = parseHotkey(this.options.hotkey);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const target = event.composedPath()[0] as HTMLElement | undefined;
      const editing = target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');
      if (editing) return;
      const keyMatches = event.key.toLowerCase() === hotkey.key || event.code.toLowerCase() === `key${hotkey.key}`;
      if (
        keyMatches &&
        event.shiftKey === hotkey.shift &&
        event.altKey === hotkey.alt &&
        event.ctrlKey === hotkey.ctrl &&
        event.metaKey === hotkey.meta
      ) {
        event.preventDefault();
        this.toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }
}
