import { applyOverrides, normalizeKey } from './overrides';
import type { FlagMap, FlagsmithLike, Overrides, ToolbarEvent } from './types';

export interface InstrumentHooks {
  /** Flagsmith delivered new flags (initial load, identity change, polling). */
  onServerFlags(flags: FlagMap): void;
  /** The app read a flag through hasFeature, getValue or getExperimentFlag. */
  onRead(key: string): void;
  /** The app sent an Experimentation event. */
  onEvent(event: Omit<ToolbarEvent, 'id' | 'at'>): void;
}

export interface Instrumentation {
  serverFlags(): FlagMap;
  setOverrides(overrides: Overrides): void;
  /** Tells the app's listeners (React hooks, onChange) that flags changed. */
  notifyApp(changed: string[]): void;
  restore(): void;
}

type AnyFn = (...args: any[]) => any;

/**
 * Connects the toolbar to a Flagsmith SDK instance without changing the app's code.
 *
 * The SDK keeps its flags in `instance.flags`, and hasFeature, getValue and
 * getAllFlags all read from it. Replacing that field with a getter lets the
 * toolbar layer your changes on top, while Flagsmith keeps writing the real
 * flags through the setter.
 */
export function instrument(flagsmith: FlagsmithLike, hooks: InstrumentHooks): Instrumentation {
  const sdk = flagsmith as FlagsmithLike & Record<string, any>;
  let serverFlags: FlagMap | null = (sdk.flags as FlagMap | null | undefined) ?? null;
  let overrides: Overrides = {};

  Object.defineProperty(sdk, 'flags', {
    configurable: true,
    enumerable: true,
    get: () => applyOverrides(serverFlags, overrides) ?? null,
    set: (value: FlagMap | null) => {
      serverFlags = value;
      hooks.onServerFlags(value ?? {});
    },
  });

  const originals: Record<string, AnyFn> = {};
  const wrap = (name: string, make: (original: AnyFn) => AnyFn) => {
    const original = sdk[name];
    if (typeof original !== 'function') return;
    originals[name] = original;
    sdk[name] = make(original);
  };
  const identity = () => sdk.identity ?? null;
  const sent = () => sdk.eventsEnabled === true;

  wrap('hasFeature', (original) => (key: string, ...rest: unknown[]) => {
    hooks.onRead(normalizeKey(String(key)));
    return original.call(sdk, key, ...rest);
  });
  wrap('getValue', (original) => (key: string, ...rest: unknown[]) => {
    hooks.onRead(normalizeKey(String(key)));
    return original.call(sdk, key, ...rest);
  });
  wrap('getExperimentFlag', (original) => (key: string) => {
    hooks.onRead(normalizeKey(String(key)));
    return original.call(sdk, key);
  });
  wrap('trackEvent', (original) => (event: string, opts?: Record<string, unknown>) => {
    hooks.onEvent({
      kind: 'event',
      name: String(event),
      value: opts?.value,
      identifier: (opts?.identifier as string) ?? identity(),
      sent: sent(),
    });
    return original.call(sdk, event, opts);
  });
  wrap('trackExposureEvent', (original) => (featureName: string, opts?: Record<string, unknown>) => {
    hooks.onEvent({
      kind: 'exposure',
      name: String(featureName),
      value: opts?.value,
      identifier: (opts?.identifier as string) ?? identity(),
      sent: sent(),
    });
    return original.call(sdk, featureName, opts);
  });

  return {
    serverFlags: () => serverFlags ?? {},
    setOverrides(next) {
      overrides = next;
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
      for (const [name, original] of Object.entries(originals)) sdk[name] = original;
    },
  };
}
