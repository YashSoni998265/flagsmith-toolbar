import { runSetupChecks, type SetupIssue } from './checks';
import { fetchFlagsFor, flagsMatch } from './compare';
import { EXPOSURE_GRACE_MS, experimentRows, exposureKey, type ExperimentRow } from './experiments';
import { instrument, type Instrumentation } from './instrument';
import { applyOverrides, changedKeys, withOverride, withoutOverride } from './overrides';
import { cloneContext, personaContext } from './personas';
import { buildPreviewUrl, readPreviewFromUrl, stripPreviewFromUrl } from './preview-link';
import { buildBugReport } from './snapshot';
import { loadSaved, save, Store, type CompareSubject, type FlagFilter, type Tab, type ToolbarState } from './store';
import type { EvaluationContextLike, FlagMap, FlagOverride, FlagValue, FlagsmithLike, Overrides, Persona, ToolbarEvent, ToolbarOptions } from './types';
import { mountUI } from './ui/mount';

const MAX_EVENTS = 50;
/** How long a flag stays highlighted after it changed in Flagsmith. */
const CHANGED_HIGHLIGHT_MS = 6000;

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
  /** Who the last flags from Flagsmith were for, to tell a refresh apart from a user switch. */
  private lastFlagsFor: string | null | undefined = undefined;
  private clockTimer: ReturnType<typeof setTimeout> | null = null;
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;
  private statusTimer: ReturnType<typeof setTimeout> | null = null;
  private compareRun = 0;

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
      exposures: {},
      welcomeDismissed: saved.welcomeDismissed ?? false,
      sharedPreview: Boolean(shared),
      setupOpen: false,
      changedInFlagsmith: {},
      refreshStatus: 'idle',
      compareA: 'page',
      compareB: options.personas?.length ? 'persona:0' : 'anonymous',
      compareStatus: 'idle',
      compareError: null,
      compareResult: null,
      clock: Date.now(),
    });

    this.instrumentation = instrument(flagsmith, {
      onServerFlags: (flags) => this.receiveServerFlags(flags),
      onRead: (key) => this.recordRead(key),
      onEvent: (event) => this.recordEvent(event),
      holdBack: () => this.isPreviewing(),
    });
    this.instrumentation.setOverrides(this.store.get().overrides);
    this.lastFlagsFor = this.currentIdentity();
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

  toggleSetup(): void {
    this.store.set((state) => ({ setupOpen: !state.setupOpen }));
  }

  /** True while you are viewing as someone else or have changed a flag. Events are held back then. */
  isPreviewing(): boolean {
    const { persona, overrides } = this.store.get();
    return Boolean(persona) || Object.keys(overrides).length > 0;
  }

  /** The identity Flagsmith is evaluating flags for right now, or null for an anonymous visitor. */
  currentIdentity(): string | null {
    return this.flagsmith.getContext?.()?.identity?.identifier ?? this.flagsmith.identity ?? null;
  }

  /** Fetches the latest flags from Flagsmith, so a change made in the dashboard shows up without a reload. */
  async refresh(): Promise<void> {
    if (!this.flagsmith.getFlags) return;
    const started = Date.now();
    this.store.set({ refreshStatus: 'loading' });
    try {
      await this.flagsmith.getFlags();
      const changed = Object.values(this.store.get().changedInFlagsmith).some((at) => at >= started);
      this.flashStatus(changed ? 'updated' : 'unchanged');
    } catch {
      this.flashStatus('error');
    }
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

  // Compare ----------------------------------------------------------------

  /** The users the Compare tab can pick from. */
  compareSubjects(): Array<{ id: CompareSubject; label: string }> {
    const personas = this.options.personas ?? [];
    return [
      { id: 'page', label: this.subjectLabel('page') },
      { id: 'anonymous', label: this.subjectLabel('anonymous') },
      ...personas.map((_, index) => ({ id: `persona:${index}`, label: this.subjectLabel(`persona:${index}`) })),
    ];
  }

  subjectLabel(subject: CompareSubject): string {
    if (subject === 'page') {
      const { persona } = this.store.get();
      const who = persona ? persona.name.split('·')[0]!.trim() : this.flagsmith.identity;
      return who ? `This page · ${who}` : 'This page';
    }
    if (subject === 'anonymous') return 'Anonymous visitor';
    return this.personaFor(subject)?.name ?? 'Unknown user';
  }

  /** Compares two users' flags. Each one is evaluated live by Flagsmith; nothing is saved. */
  async compare(a: CompareSubject, b: CompareSubject): Promise<void> {
    const run = ++this.compareRun;
    this.store.set({ compareA: a, compareB: b, compareStatus: 'loading', compareError: null });
    try {
      const [flagsA, flagsB] = await Promise.all([this.flagsFor(a), this.flagsFor(b)]);
      if (run !== this.compareRun || this.destroyed) return;
      this.store.set({ compareStatus: 'done', compareResult: { a: flagsA, b: flagsB, at: Date.now() } });
    } catch (error) {
      if (run !== this.compareRun || this.destroyed) return;
      this.store.set({ compareStatus: 'error', compareError: `Flagsmith could not evaluate these users: ${errorMessage(error)}` });
    }
  }

  private personaFor(subject: CompareSubject): Persona | undefined {
    const index = Number(subject.split(':')[1]);
    return subject.startsWith('persona:') ? this.options.personas?.[index] : undefined;
  }

  private async flagsFor(subject: CompareSubject): Promise<FlagMap> {
    if (subject === 'page') return this.effectiveFlags();
    const { apiUrl, environmentKey } = this.connection();
    if (!apiUrl || !environmentKey) throw new Error('the SDK has not connected to Flagsmith yet');
    const persona = subject === 'anonymous' ? null : this.personaFor(subject);
    if (persona === undefined) throw new Error('that user no longer exists');
    return fetchFlagsFor(persona, { api: apiUrl, environmentKey, headers: this.flagsmith.headers ?? null });
  }

  // Experiments and setup ------------------------------------------------------

  /** The experiments behind this page's flags, for the user Flagsmith is evaluating right now. */
  experiments(): ExperimentRow[] {
    const { serverFlags, reads, exposures, clock } = this.store.get();
    return experimentRows({
      flags: serverFlags,
      reads,
      exposures,
      identity: this.currentIdentity(),
      eventsEnabled: this.flagsmith.eventsEnabled === true,
      now: Math.max(clock, Date.now()),
    });
  }

  /** Common setup mistakes on this page. */
  setupIssues(): SetupIssue[] {
    const { serverFlags, reads, events } = this.store.get();
    return runSetupChecks({
      serverFlags,
      reads,
      environmentKey: this.connection().environmentKey,
      loadingState: this.flagsmith.loadingState,
      identity: this.currentIdentity(),
      events,
      experiments: this.experiments(),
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
    for (const timer of [this.saveTimer, this.clockTimer, this.highlightTimer, this.statusTimer]) if (timer) clearTimeout(timer);
    this.instrumentation.restore();
  }

  private receiveServerFlags(flags: FlagMap): void {
    const before = this.store.get().serverFlags;
    const who = this.currentIdentity();
    // Same user as last time, so any difference was made in Flagsmith (a refresh or polling),
    // not by switching users. Those flags are highlighted for a few seconds.
    const sameUser = who === this.lastFlagsFor && Object.keys(before).length > 0;
    this.lastFlagsFor = who;
    const changed = sameUser ? Object.keys({ ...before, ...flags }).filter((key) => !flagsMatch(before[key], flags[key])) : [];
    const now = Date.now();
    this.store.set((state) => ({
      serverFlags: { ...flags },
      changedInFlagsmith: changed.length ? { ...state.changedInFlagsmith, ...Object.fromEntries(changed.map((key) => [key, now])) } : state.changedInFlagsmith,
    }));
    if (changed.length) {
      if (this.highlightTimer) clearTimeout(this.highlightTimer);
      this.highlightTimer = setTimeout(() => this.store.set({ changedInFlagsmith: {} }), CHANGED_HIGHLIGHT_MS);
    }
    this.tickLater();
  }

  private recordEvent(event: Omit<ToolbarEvent, 'id' | 'at'>): void {
    const full: ToolbarEvent = { ...event, id: ++this.eventId, at: Date.now() };
    this.store.set((state) => ({
      events: [full, ...state.events].slice(0, MAX_EVENTS),
      exposures: full.kind === 'exposure' && full.key ? { ...state.exposures, [exposureKey(full.key, full.identifier)]: full } : state.exposures,
    }));
  }

  private flashStatus(status: ToolbarState['refreshStatus']): void {
    this.store.set({ refreshStatus: status });
    if (this.statusTimer) clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.store.set({ refreshStatus: 'idle' }), 2500);
  }

  /** Re-renders once the exposure grace period has passed, so a missing exposure shows up. */
  private tickLater(): void {
    if (this.clockTimer) clearTimeout(this.clockTimer);
    this.clockTimer = setTimeout(() => {
      if (!this.destroyed) this.store.set({ clock: Date.now() });
    }, EXPOSURE_GRACE_MS + 100);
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
        this.tickLater();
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
