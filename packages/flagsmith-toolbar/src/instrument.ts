import { applyOverrides, normalizeKey } from './overrides';
import type { EventStatus, FlagMap, FlagsmithLike, Overrides, ToolbarEvent } from './types';

export interface InstrumentHooks {
  /** Flagsmith delivered new flags (initial load, identity change, refresh, polling). */
  onServerFlags(flags: FlagMap): void;
  /** The app read a flag through hasFeature, getValue or getExperimentFlag. */
  onRead(key: string): void;
  /** The app tracked an Experimentation event or exposure. */
  onEvent(event: Omit<ToolbarEvent, 'id' | 'at'>): void;
  /**
   * True while you are previewing (viewing as someone else, or with a changed flag).
   * Events are then held back instead of sent, so test visits never count in real results.
   */
  holdBack(): boolean;
  /**
   * The app switched users itself (identify, logout or setContext), rather than the
   * toolbar. Called once Flagsmith has answered for the new user.
   */
  onAppContextChange?(): void;
  /** True while the toolbar itself is changing the context, so its own calls aren't mistaken for the app's. */
  isOwnContextChange?(): boolean;
}

export interface Instrumentation {
  serverFlags(): FlagMap;
  setOverrides(overrides: Overrides): void;
  /** Tells the app's listeners (React hooks, onChange) that flags changed. */
  notifyApp(changed: string[]): void;
  restore(): void;
}

type AnyFn = (...args: any[]) => any;
type TrackOptions = { identifier?: string | null; value?: unknown } & Record<string, unknown>;

/**
 * Connects the toolbar to a Flagsmith SDK instance without changing the app's code.
 *
 * The SDK keeps its flags in `instance.flags`, and hasFeature, getValue and
 * getAllFlags all read from it. Replacing that field with a getter lets the
 * toolbar layer your changes on top, while Flagsmith keeps writing the real
 * flags through the setter.
 *
 * The event methods are wrapped too. getExperimentFlag records its exposure
 * through trackExposureEvent, so every exposure passes through one place.
 */
export function instrument(flagsmith: FlagsmithLike, hooks: InstrumentHooks): Instrumentation {
  const sdk = flagsmith as FlagsmithLike & Record<string, any>;
  let serverFlags: FlagMap | null = (sdk.flags as FlagMap | null | undefined) ?? null;
  let overrides: Overrides = {};
  // The app may read flags hundreds of times per render, so the merged flags are
  // built once and reused until Flagsmith's flags or your changes change.
  let merged: FlagMap | null = null;
  let mergedIsCurrent = false;

  Object.defineProperty(sdk, 'flags', {
    configurable: true,
    enumerable: true,
    get: () => {
      if (!mergedIsCurrent) {
        merged = applyOverrides(serverFlags, overrides) ?? null;
        mergedIsCurrent = true;
      }
      return merged;
    },
    set: (value: FlagMap | null) => {
      serverFlags = value;
      mergedIsCurrent = false;
      hooks.onServerFlags(value ?? {});
    },
  });

  const keys = new Map<string, string>();
  const keyOf = (key: unknown) => {
    const raw = String(key);
    let normalized = keys.get(raw);
    if (normalized === undefined) {
      normalized = normalizeKey(raw);
      if (keys.size < 5000) keys.set(raw, normalized);
    }
    return normalized;
  };

  const originals: Record<string, AnyFn> = {};
  /** Methods that came from the SDK's prototype, so restoring means removing our copy. */
  const inherited = new Set<string>();
  const wrap = (name: string, make: (original: AnyFn) => AnyFn) => {
    const original = sdk[name];
    if (typeof original !== 'function') return;
    if (!Object.prototype.hasOwnProperty.call(sdk, name)) inherited.add(name);
    originals[name] = original;
    sdk[name] = make(original);
  };
  const identity = (): string | null => sdk.getContext?.()?.identity?.identifier ?? sdk.identity ?? null;
  const eventsOn = () => sdk.eventsEnabled === true;

  wrap('hasFeature', (original) => (key: string, ...rest: unknown[]) => {
    hooks.onRead(keyOf(key));
    return original.call(sdk, key, ...rest);
  });
  wrap('getValue', (original) => (key: string, ...rest: unknown[]) => {
    hooks.onRead(keyOf(key));
    return original.call(sdk, key, ...rest);
  });
  wrap('getExperimentFlag', (original) => (key: string) => {
    hooks.onRead(keyOf(key));
    return original.call(sdk, key);
  });
  wrap('trackEvent', (original) => (event: string, opts?: TrackOptions) => {
    const held = hooks.holdBack();
    const status: EventStatus = held ? 'held' : eventsOn() ? 'sent' : 'off';
    hooks.onEvent({ kind: 'event', name: String(event), value: opts?.value, identifier: opts?.identifier ?? identity(), status });
    if (held) return undefined;
    return original.call(sdk, event, opts);
  });
  wrap('trackExposureEvent', (original) => (featureName: string, opts?: TrackOptions) => {
    const held = hooks.holdBack();
    const who = opts?.identifier ?? identity();
    const status: EventStatus = held ? 'held' : !eventsOn() ? 'off' : !who ? 'no-identity' : 'sent';
    hooks.onEvent({
      kind: 'exposure',
      name: String(featureName),
      key: normalizeKey(String(featureName)),
      value: opts?.value,
      identifier: who,
      status,
    });
    if (held) return undefined;
    return original.call(sdk, featureName, opts);
  });

  // Notice when the app itself switches users, for example after a login, while a preview is on.
  for (const name of ['identify', 'logout', 'setContext']) {
    wrap(name, (original) => (...args: unknown[]) => {
      const fromApp = !hooks.isOwnContextChange?.();
      const result = original.apply(sdk, args);
      if (fromApp && hooks.onAppContextChange) {
        const notify = () => hooks.onAppContextChange?.();
        Promise.resolve(result).then(notify, notify);
      }
      return result;
    });
  }

  return {
    serverFlags: () => serverFlags ?? {},
    setOverrides(next) {
      overrides = next;
      mergedIsCurrent = false;
    },
    notifyApp(changed) {
      try {
        sdk.onChange?.(serverFlags, { isFromServer: false, flagsChanged: changed, traitsChanged: null }, sdk.loadingState);
      } catch (error) {
        console.error('[flagsmith-toolbar] onChange threw', error);
      }
      sdk._trigger?.();
    },
    restore() {
      Object.defineProperty(sdk, 'flags', { configurable: true, enumerable: true, writable: true, value: serverFlags });
      for (const [name, original] of Object.entries(originals)) {
        if (inherited.has(name)) delete sdk[name];
        else sdk[name] = original;
      }
    },
  };
}
