/**
 * Flagsmith Toolbar: a developer toolbar for the Flagsmith JS SDK.
 *
 *   import flagsmith from '@flagsmith/flagsmith';
 *   import FlagsmithToolbar from 'flagsmith-toolbar';
 *
 *   FlagsmithToolbar.init(flagsmith, { enabled: import.meta.env.DEV });
 *   FlagsmithToolbar.show();
 *   FlagsmithToolbar.hide();
 *
 * The API follows the design sketched in flagsmith-js-client issue #233.
 */
import { ToolbarController } from './controller';
import type { FlagsmithLike, ToolbarOptions } from './types';

let current: ToolbarController | null = null;

/** Attaches the toolbar to a Flagsmith SDK instance. Call it before or after flagsmith.init(). */
export function init(flagsmith: FlagsmithLike, options: ToolbarOptions = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return; // server-side rendering
  if (options.enabled === false) return;
  current?.destroy();
  current = null;
  try {
    const controller = new ToolbarController(flagsmith, options);
    controller.start();
    current = controller;
  } catch (error) {
    // A developer tool must never take the app down with it.
    console.error('[flagsmith-toolbar] could not start', error);
  }
}

/** Opens the toolbar panel. */
export function show(): void {
  current?.open();
}

/** Closes the toolbar panel. The launcher button stays. */
export function hide(): void {
  current?.close();
}

export function toggle(): void {
  current?.toggle();
}

/** Removes the toolbar and puts the SDK back exactly as it was. */
export function destroy(): void {
  current?.destroy();
  current = null;
}

export { explainReason, parseReason } from './reasons';
export type { Explanation, ReasonKind } from './reasons';
export type { FlagMap, FlagOverride, FlagValue, FlagsmithLike, Overrides, Persona, ToolbarFlag, ToolbarOptions, TraitValue } from './types';

const FlagsmithToolbar = { init, show, hide, toggle, destroy };
export default FlagsmithToolbar;
