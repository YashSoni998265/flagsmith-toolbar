import { useEffect, useRef, useState } from 'preact/hooks';
import type { ToolbarController } from '../controller';
import { FLAG_TYPE_LABELS, flagGroups, flagType } from '../flag-list';
import { formatValue, parseValueInput } from '../overrides';
import { explainReason } from '../reasons';
import type { FlagFilter, ToolbarState } from '../store';
import type { FlagMap, ToolbarFlag } from '../types';
import { copyText } from './hooks';
import { ExternalIcon, ResetIcon, UserIcon } from './icons';

interface Props {
  controller: ToolbarController;
  state: ToolbarState;
  flags: FlagMap;
}

export function FlagsTab({ controller, state, flags }: Props) {
  const keys = Object.keys(flags);
  const usedCount = keys.filter((key) => key in state.reads).length;
  const changedCount = Object.keys(state.overrides).length;
  const groups = flagGroups({ flags, reads: state.reads, overrides: state.overrides, filter: state.filter, search: state.search });
  const filters: Array<[FlagFilter, string, number]> = [
    ['all', 'All', keys.length],
    ['page', 'On this page', usedCount],
    ['changed', 'Changed', changedCount],
  ];

  return (
    <div class="fst-stack">
      {!state.welcomeDismissed && <Welcome controller={controller} />}
      <ViewingAs controller={controller} state={state} />
      <input
        class="fst-input fst-search"
        type="search"
        placeholder="Search flags or values"
        aria-label="Search flags"
        value={state.search}
        onInput={(event) => controller.setSearch(event.currentTarget.value)}
      />
      <div class="fst-segmented" role="group" aria-label="Filter flags">
        {filters.map(([id, label, count]) => (
          <button class={`fst-segment${state.filter === id ? ' is-active' : ''}`} aria-pressed={state.filter === id} onClick={() => controller.setFilter(id)}>
            {label}
            <span class="fst-segment-count">{count}</span>
          </button>
        ))}
      </div>
      {keys.length === 0 ? (
        <div class="fst-empty">
          <p>
            <strong>Waiting for flags from Flagsmith…</strong>
          </p>
          <p>They appear here as soon as the SDK loads them.</p>
        </div>
      ) : groups.length === 0 ? (
        <div class="fst-empty">No flags match.</div>
      ) : (
        groups.map((group) => (
          <div class="fst-group" key={group.id}>
            {group.title && (
              <p class="fst-section-title fst-group-title">
                {group.title}
                <span class="fst-group-count">{group.keys.length}</span>
              </p>
            )}
            <ul class="fst-list" aria-label={group.title ?? 'Flags'}>
              {group.keys.map((key) => (
                <FlagRow
                  key={key}
                  controller={controller}
                  flagKey={key}
                  flag={flags[key]!}
                  server={state.serverFlags[key]}
                  changed={key in state.overrides}
                  fresh={key in state.changedInFlagsmith}
                  used={key in state.reads}
                  pages={state.seenOn[key] ?? []}
                  expanded={state.expanded === key}
                />
              ))}
            </ul>
          </div>
        ))
      )}
      {changedCount > 0 && (
        <button class="fst-link-btn" onClick={() => controller.resetAll()}>
          Reset {changedCount === 1 ? 'your change' : `all ${changedCount} changes`}
        </button>
      )}
    </div>
  );
}

function Welcome({ controller }: { controller: ToolbarController }) {
  return (
    <div class="fst-welcome">
      <strong class="fst-welcome-title">See what Flagsmith is doing on this page</strong>
      <ol>
        <li>
          <strong>Why:</strong> open any flag to see why it has its value.
        </li>
        <li>
          <strong>Try the other side:</strong> flip a flag. Only you see the change.
        </li>
        <li>
          <strong>View as and Compare:</strong> see the page as another user, or compare two users side by side.
        </li>
      </ol>
      <p class="fst-welcome-note">The badge at the top checks your Flagsmith setup for common mistakes.</p>
      <button class="fst-btn fst-btn--primary" onClick={() => controller.dismissWelcome()}>
        Got it
      </button>
    </div>
  );
}

function ViewingAs({ controller, state }: { controller: ToolbarController; state: ToolbarState }) {
  const identity = controller.flagsmith.identity;
  const who = state.persona?.name ?? (identity ? `identity ${identity}` : 'an anonymous visitor');
  return (
    <div class="fst-viewing">
      <UserIcon />
      <span>
        Flags for <strong>{who}</strong>
      </span>
      {state.personaStatus === 'loading' && <span class="fst-spinner" aria-label="Loading" />}
      <button class="fst-link-btn" onClick={() => controller.setTab('viewas')}>
        Change
      </button>
    </div>
  );
}

interface RowProps {
  controller: ToolbarController;
  flagKey: string;
  flag: ToolbarFlag;
  server: ToolbarFlag | undefined;
  changed: boolean;
  /** The value just changed in Flagsmith (seen on a refresh). */
  fresh: boolean;
  used: boolean;
  /** The pages this flag was read on this session. */
  pages: string[];
  expanded: boolean;
}

function FlagRow({ controller, flagKey, flag, server, changed, fresh, used, pages, expanded }: RowProps) {
  const why = explainReason(flag.reason);
  // The kind of flag comes from Flagsmith's own value, so a change you made doesn't relabel it.
  const type = flagType(server ?? flag);
  return (
    <li class={`fst-flag${changed ? ' is-changed' : ''}${fresh ? ' is-fresh' : ''}`}>
      <div class="fst-flag-main">
        <button class="fst-flag-summary" aria-expanded={expanded} onClick={() => controller.toggleExpanded(flagKey)}>
          <span class="fst-flag-name">
            {used && <span class="fst-used" title="Used on this page" />}
            <code>{flagKey}</code>
            {fresh && <span class="fst-fresh">Changed in Flagsmith</span>}
            <span class="fst-type">{FLAG_TYPE_LABELS[type]}</span>
          </span>
          <span class="fst-flag-meta">
            <span class={`fst-reason fst-reason--${why.kind}`} title={why.detail}>
              {why.label}
            </span>
            <span class="fst-flag-value">{formatValue(flag.value)}</span>
          </span>
        </button>
        <Switch checked={flag.enabled} label={`${flagKey}: turn ${flag.enabled ? 'off' : 'on'} just for you`} onChange={(enabled) => controller.setEnabled(flagKey, enabled)} />
      </div>
      {expanded && <FlagDetails controller={controller} flagKey={flagKey} flag={flag} server={server} changed={changed} pages={pages} />}
    </li>
  );
}

function FlagDetails({ controller, flagKey, flag, server, changed, pages }: Omit<RowProps, 'used' | 'expanded' | 'fresh'>) {
  const [copied, setCopied] = useState(false);
  const why = explainReason(flag.reason);
  const serverWhy = explainReason(server?.reason);
  const link = controller.dashboardLink(flagKey);
  return (
    <div class="fst-details">
      <p>
        <strong>Why: </strong>
        {why.detail}
      </p>
      {changed && server && (
        <p class="fst-muted">
          Flagsmith says: <strong>{server.enabled ? 'on' : 'off'}</strong>, {formatValue(server.value)} ({serverWhy.label.toLowerCase()})
        </p>
      )}
      {server?.reason && (
        <p class="fst-raw" title="The reason exactly as Flagsmith sent it">
          <code>{server.reason}</code>
        </p>
      )}
      <p class="fst-muted fst-pages">
        {pages.length ? (
          <>
            Read on:{' '}
            {pages.map((page, index) => (
              <span key={page}>
                {index > 0 && ', '}
                <code>{page}</code>
              </span>
            ))}
          </>
        ) : (
          'Not read on any page yet'
        )}
      </p>
      {server?.experiment && (
        <p class="fst-muted">
          Experiment <strong>{server.experiment.name}</strong>:{' '}
          {server.experiment.inExperiment ? 'this user is in it.' : "this user isn't enrolled."}{' '}
          <button class="fst-link-btn" onClick={() => controller.setTab('experiments')}>
            See exposures
          </button>
        </p>
      )}
      <ValueEditor controller={controller} flagKey={flagKey} flag={flag} />
      <div class="fst-actions">
        {changed && (
          <button class="fst-btn" onClick={() => controller.resetFlag(flagKey)}>
            <ResetIcon /> Reset to Flagsmith
          </button>
        )}
        {link && (
          <a class="fst-btn" href={link} target="_blank" rel="noreferrer">
            Open in Flagsmith <ExternalIcon />
          </a>
        )}
        <button
          class="fst-btn"
          onClick={async () => {
            setCopied(await copyText(flagKey));
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? 'Copied' : 'Copy key'}
        </button>
      </div>
    </div>
  );
}

function ValueEditor({ controller, flagKey, flag }: { controller: ToolbarController; flagKey: string; flag: ToolbarFlag }) {
  const current = flag.value === null || flag.value === undefined ? '' : String(flag.value);
  const [draft, setDraft] = useState(current);
  const shown = useRef(current);
  // Follow the flag when its value really changes, but never wipe what you're typing:
  // effects run a frame late, so an unconditional reset here would undo fast typing.
  useEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    setDraft(current);
  }, [current]);
  return (
    <form
      class="fst-value"
      onSubmit={(event) => {
        event.preventDefault();
        controller.setValue(flagKey, parseValueInput(draft, flag.value));
      }}
    >
      <label class="fst-label" for={`fst-value-${flagKey}`}>
        Value, just for you
      </label>
      <div class="fst-value-row">
        <input id={`fst-value-${flagKey}`} class="fst-input" value={draft} placeholder="No value" onInput={(event) => setDraft(event.currentTarget.value)} />
        <button class="fst-btn fst-btn--primary" type="submit" disabled={draft === current}>
          Apply
        </button>
      </div>
    </form>
  );
}

function Switch({ checked, label, onChange }: { checked: boolean; label: string; onChange: (value: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} title={label} class={`fst-switch${checked ? ' is-on' : ''}`} onClick={() => onChange(!checked)}>
      <span class="fst-switch-thumb" />
    </button>
  );
}
