import { useEffect, useRef } from 'preact/hooks';
import type { ToolbarController } from '../controller';
import { formatHotkey } from '../controller';
import type { Tab, ToolbarState } from '../store';
import { CompareTab } from './CompareTab';
import { ExperimentsTab } from './ExperimentsTab';
import { FlagsTab } from './FlagsTab';
import { useStore } from './hooks';
import { CloseIcon, FlagIcon, RefreshIcon } from './icons';
import { SetupChip, SetupList } from './SetupCheck';
import { ShareTab } from './ShareTab';
import { ViewAsTab } from './ViewAsTab';

interface Props {
  controller: ToolbarController;
}

const shortKey = (key: string) => (key.length > 10 ? `${key.slice(0, 6)}…` : key);

/** Below this width the panel floats over the page even in "push" mode. */
const PUSH_MIN_WIDTH = 900;
/** Panel width plus its margin and a gap. */
const PANEL_SPACE = '424px';

/**
 * Marks <html data-flagsmith-toolbar="open|closed"> so apps can style around the
 * toolbar, and in "push" mode makes room for the open panel on wide screens.
 */
function useHostLayout(controller: ToolbarController, open: boolean) {
  const { layout, position } = controller.options;
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.flagsmithToolbar = open ? 'open' : 'closed';
    if (layout !== 'push' || !open) return;
    const property = position === 'left' ? 'padding-left' : 'padding-right';
    const previous = html.style.getPropertyValue(property);
    const restore = () => (previous ? html.style.setProperty(property, previous) : html.style.removeProperty(property));
    const apply = () => (window.innerWidth >= PUSH_MIN_WIDTH ? html.style.setProperty(property, PANEL_SPACE) : restore());
    apply();
    window.addEventListener('resize', apply);
    return () => {
      window.removeEventListener('resize', apply);
      restore();
    };
  }, [open, layout, position]);
  useEffect(() => () => void delete document.documentElement.dataset.flagsmithToolbar, []);
}

export function App({ controller }: Props) {
  const state = useStore(controller.store);
  // Opened by you (not restored from last time): move focus into the panel, like a dialog.
  const wasOpen = useRef(state.open);
  const focusOnOpen = state.open && !wasOpen.current;
  wasOpen.current = state.open;
  const changed = Object.keys(state.overrides).length;
  const previewing = Boolean(state.persona) || changed > 0;
  useHostLayout(controller, state.open);
  const pushed = controller.options.layout === 'push' && state.open && window.innerWidth >= PUSH_MIN_WIDTH;
  return (
    <div class={`fst${controller.options.position === 'left' ? ' fst--left' : ''}${pushed ? ' fst--pushed' : ''}`}>
      {previewing && <Banner controller={controller} state={state} changed={changed} />}
      {state.open ? <Panel controller={controller} state={state} focusOnOpen={focusOnOpen} /> : <Launcher controller={controller} changed={changed} />}
    </div>
  );
}

function Launcher({ controller, changed }: Props & { changed: number }) {
  return (
    <button
      class="fst-launcher"
      onClick={() => controller.open()}
      title={`Flagsmith Toolbar (${formatHotkey(controller.options.hotkey)})`}
      aria-label="Flags: open Flagsmith Toolbar"
    >
      <FlagIcon />
      <span>Flags</span>
      {changed > 0 && (
        <span class="fst-badge" aria-label={`${changed} changed`}>
          {changed}
        </span>
      )}
    </button>
  );
}

function Banner({ controller, state, changed }: Props & { state: ToolbarState; changed: number }) {
  const parts: string[] = [];
  if (state.persona) parts.push(`Viewing as ${state.persona.name}`);
  if (changed) parts.push(`${changed} flag${changed === 1 ? '' : 's'} changed`);
  return (
    <div class="fst-banner" role="status">
      <span class="fst-banner-tag">{state.sharedPreview ? 'Shared preview' : 'Preview'}</span>
      <span class="fst-banner-text">{parts.join(' · ')}</span>
      <span class="fst-banner-muted">Only you see this</span>
      <button class="fst-banner-btn" onClick={() => void controller.exitPreview()}>
        Exit preview
      </button>
    </div>
  );
}

const REFRESH_TEXT: Record<ToolbarState['refreshStatus'], string> = {
  idle: '',
  loading: 'Getting the latest flags from Flagsmith…',
  updated: 'Updated: the highlighted flags changed in Flagsmith.',
  unchanged: 'Up to date: nothing changed in Flagsmith.',
  error: "Couldn't reach Flagsmith. Try again in a moment.",
};

function Panel({ controller, state, focusOnOpen }: Props & { state: ToolbarState; focusOnOpen: boolean }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focusOnOpen) panel.current?.focus({ preventScroll: true });
  }, []);
  const connection = controller.connection();
  const flags = controller.effectiveFlags();
  const flagCount = Object.keys(flags).length;
  const issues = controller.setupIssues();
  const needsAttention = controller.experiments().some((row) => row.state === 'missing' || row.state === 'events-off');
  const tabs: Array<[Tab, string, boolean]> = [
    ['flags', flagCount ? `Flags (${flagCount})` : 'Flags', false],
    ['viewas', 'View as', false],
    ['compare', 'Compare', false],
    ['share', 'Share', false],
    ['experiments', 'Experiments', needsAttention],
  ];
  return (
    <section
      ref={panel}
      class="fst-panel"
      role="dialog"
      aria-label="Flagsmith Toolbar"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') controller.close();
      }}
      onPointerDown={(event) => {
        // Safari doesn't focus a button you click, so keys like Esc would go to the page.
        // Keep focus inside the panel unless you clicked something that takes it.
        const target = event.target as HTMLElement;
        if (!target.closest('input, textarea, select, [contenteditable]')) panel.current?.focus({ preventScroll: true });
      }}
    >
      <header class="fst-header">
        <div class="fst-title">
          <FlagIcon />
          <span>Flagsmith Toolbar</span>
        </div>
        <div class="fst-header-actions">
          {flagCount > 0 && <SetupChip controller={controller} issues={issues} open={state.setupOpen} />}
          {controller.flagsmith.getFlags && (
            <button
              class={`fst-icon-btn${state.refreshStatus === 'loading' ? ' is-spinning' : ''}`}
              aria-label="Get the latest flags from Flagsmith"
              title="Get the latest flags from Flagsmith"
              disabled={state.refreshStatus === 'loading'}
              onClick={() => void controller.refresh()}
            >
              <RefreshIcon />
            </button>
          )}
          <button class="fst-icon-btn" aria-label="Close toolbar" title={`Close (${formatHotkey(controller.options.hotkey)})`} onClick={() => controller.close()}>
            <CloseIcon />
          </button>
        </div>
      </header>
      <div class="fst-connection" title={connection.apiUrl ?? 'Not connected yet'}>
        <span class={`fst-dot${flagCount ? ' fst-dot--ok' : ''}`} />
        <span>
          {connection.selfHosted ? 'Self-hosted Flagsmith' : connection.host ? 'Flagsmith Cloud' : 'Flagsmith'}
          {connection.host ? ` · ${connection.host}` : ''}
        </span>
        {connection.environmentKey && (
          <code class="fst-env" title={`Environment key ${connection.environmentKey}`}>
            {shortKey(connection.environmentKey)}
          </code>
        )}
      </div>
      {state.refreshStatus !== 'idle' && (
        <p class={`fst-refresh fst-refresh--${state.refreshStatus}`} role="status">
          {REFRESH_TEXT[state.refreshStatus]}
        </p>
      )}
      <nav class="fst-tabs" role="tablist" aria-label="Toolbar sections">
        {tabs.map(([id, label, attention]) => (
          <button role="tab" aria-selected={state.tab === id} class={`fst-tab${state.tab === id ? ' is-active' : ''}`} onClick={() => controller.setTab(id)}>
            {label}
            {attention && <span class="fst-tab-dot" aria-label="needs attention" />}
          </button>
        ))}
      </nav>
      <div class="fst-body">
        {state.setupOpen && <SetupList controller={controller} issues={issues} />}
        {state.tab === 'flags' && <FlagsTab controller={controller} state={state} flags={flags} />}
        {state.tab === 'viewas' && <ViewAsTab controller={controller} state={state} />}
        {state.tab === 'compare' && <CompareTab controller={controller} state={state} />}
        {state.tab === 'share' && <ShareTab controller={controller} state={state} />}
        {state.tab === 'experiments' && <ExperimentsTab controller={controller} state={state} />}
      </div>
      <footer class="fst-footer">
        <span>
          {formatHotkey(controller.options.hotkey)
            .split('+')
            .map((key, index) => (
              <>
                {index > 0 && '+'}
                <kbd>{key}</kbd>
              </>
            ))}{' '}
          opens and closes
        </span>
        <a href="https://github.com/YashSoni998265/flagsmith-toolbar" target="_blank" rel="noreferrer">
          flagsmith-toolbar
        </a>
      </footer>
    </section>
  );
}
