export type FlagValue = string | number | boolean | null;

/** A flag as the Flagsmith JS SDK stores it. */
export interface ToolbarFlag {
  id?: number;
  enabled: boolean;
  value: FlagValue;
  variant?: string;
  /** Why the flag has this value, e.g. "TARGETING_MATCH; segment=Pro members". Flagsmith 2.295+. */
  reason?: string;
  experiment?: { id: number; name: string; inExperiment: boolean };
}

export type FlagMap = Record<string, ToolbarFlag>;

/** A change made in the toolbar. Only the fields that are set replace the real flag. */
export interface FlagOverride {
  enabled?: boolean;
  value?: FlagValue;
}

export type Overrides = Record<string, FlagOverride>;

export type TraitValue = string | number | boolean;

/** A user to preview the app as. */
export interface Persona {
  /** Shown in the toolbar, e.g. "Priya · Pro member · India". */
  name: string;
  description?: string;
  /**
   * A real identity in Flagsmith. Its identity overrides apply.
   * Leave it out to preview a temporary user that Flagsmith never saves.
   */
  identifier?: string;
  /** Traits to evaluate with. They are sent as transient, so they are never saved. */
  traits?: Record<string, TraitValue>;
}

export interface ToolbarOptions {
  /** Set to false to turn the toolbar off, for example in production. Defaults to true. */
  enabled?: boolean;
  /** Ready-made users for the "View as" tab. */
  personas?: Persona[];
  /** Your Flagsmith dashboard URL, used for "Open in Flagsmith" links. */
  dashboardUrl?: string;
  /** Your Flagsmith project ID, used for "Open in Flagsmith" links. */
  projectId?: string | number;
  /** Keyboard shortcut that opens and closes the toolbar. Defaults to "shift+f". */
  hotkey?: string;
  /** Open the panel straight away. Defaults to false. */
  open?: boolean;
  /** Which side of the screen the toolbar sits on. Defaults to "right". */
  position?: 'right' | 'left';
  /**
   * "overlay" (default) floats the panel over the page. "push" makes room for it on
   * wide screens, so the panel never covers the page you're testing.
   */
  layout?: 'overlay' | 'push';
  /** localStorage key for the toolbar's saved state. Defaults to "flagsmith-toolbar". */
  storageKey?: string;
}

export interface ToolbarEvent {
  id: number;
  at: number;
  kind: 'exposure' | 'event';
  name: string;
  value?: unknown;
  identifier?: string | null;
  /** False when the SDK drops the event because it was started without enableEvents. */
  sent: boolean;
}

export interface TraitContext {
  value: unknown;
  transient?: boolean;
}

export interface IdentityContext {
  identifier?: string | null;
  transient?: boolean | null;
  traits?: Record<string, TraitContext | null> | null;
  [key: string]: unknown;
}

export interface EvaluationContextLike {
  environment?: { apiKey: string; [key: string]: unknown } | null;
  identity?: IdentityContext | null;
  [key: string]: unknown;
}

/**
 * The parts of a Flagsmith JS SDK instance (`@flagsmith/flagsmith`) the toolbar uses.
 * Declared structurally so the toolbar works with any compatible instance.
 */
export interface FlagsmithLike {
  api?: string | null;
  identity?: string | null;
  initialised?: boolean;
  loadingState?: unknown;
  /** True when the SDK was started with enableEvents and sends Experimentation events. */
  readonly eventsEnabled?: boolean;
  getAllFlags(): FlagMap | null | undefined;
  hasFeature(key: string, options?: any): boolean;
  getValue(key: string, options?: any, skipAnalytics?: boolean): any;
  getContext(): EvaluationContextLike;
  setContext(context: any): Promise<void>;
  trackEvent?(event: string, opts?: any): void;
  trackExposureEvent?(featureName: string, opts?: any): void;
  getExperimentFlag?(featureName: string): unknown;
}
