import type { ToolbarController } from '../controller';
import type { ExperimentRow } from '../experiments';
import { formatValue } from '../overrides';
import type { ToolbarState } from '../store';
import type { ToolbarEvent } from '../types';
import { AlertIcon, CheckIcon, FlaskIcon, InfoIcon } from './icons';

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

interface Props {
  controller: ToolbarController;
  state: ToolbarState;
}

export function ExperimentsTab({ controller, state }: Props) {
  const rows = controller.experiments();
  const identity = controller.currentIdentity();
  return (
    <div class="fst-stack">
      {controller.isPreviewing() && (
        <div class="fst-callout">
          <InfoIcon />
          <span>
            You're previewing, so the toolbar holds events back. Test visits never count in your real experiment results.
          </span>
        </div>
      )}

      <div class="fst-section-title">Experiments on this page</div>
      {rows.length === 0 ? (
        <div class="fst-card fst-muted">
          {identity
            ? 'None of the flags for this user are in a running experiment.'
            : 'Flagsmith only puts identified users into experiments, and nobody is identified yet. Use View as, or sign in to your app, to see them here.'}
        </div>
      ) : (
        <ul class="fst-list">
          {rows.map((row) => (
            <ExperimentCard key={row.key} row={row} previewing={controller.isPreviewing()} />
          ))}
        </ul>
      )}

      <div class="fst-section-title">Events{state.events.length ? ` (${state.events.length})` : ''}</div>
      <EventList events={state.events} />
    </div>
  );
}

const TONE: Record<ExperimentRow['state'], 'good' | 'bad' | 'neutral'> = {
  recorded: 'good',
  held: 'neutral',
  previewing: 'neutral',
  waiting: 'neutral',
  missing: 'bad',
  'events-off': 'bad',
  'not-read': 'neutral',
  'not-enrolled': 'neutral',
  disabled: 'neutral',
};

function statusText(row: ExperimentRow, previewing: boolean): string {
  const at = row.exposure ? time(row.exposure.at) : '';
  switch (row.state) {
    case 'recorded':
      return `Exposure recorded at ${at}, so this visit counts.`;
    case 'held':
      return previewing
        ? `Exposure held back at ${at} because you're previewing, so this visit isn't counted.`
        : `Exposure held back at ${at}, while you were previewing. Reload the page to record a real one.`;
    case 'previewing':
      return "You're previewing, so any exposure is held back and this visit isn't counted.";
    case 'waiting':
      return 'Waiting for the page to record the exposure…';
    case 'missing':
      return "No exposure recorded. The page shows this variant but never records that the user saw it, so they won't be counted. Read the flag with getExperimentFlag, or useExperiment in React.";
    case 'events-off':
      return "Exposures can't be recorded, because Flagsmith was started without enableEvents.";
    case 'not-read':
      return "This page doesn't use this flag.";
    case 'not-enrolled':
      return "Flagsmith didn't put this user in the experiment, so they get the control value and aren't counted.";
    case 'disabled':
      return "The flag is off for this user, so there's nothing to expose.";
  }
}

function ExperimentCard({ row, previewing }: { row: ExperimentRow; previewing: boolean }) {
  const tone = TONE[row.state];
  return (
    <li class={`fst-exp fst-exp--${tone}`}>
      <div class="fst-exp-head">
        <FlaskIcon />
        <strong>{row.name}</strong>
      </div>
      <div class="fst-exp-meta">
        <code>{row.key}</code>
        {row.inExperiment ? (
          <span>
            in the experiment, sees <strong>{formatValue(row.value)}</strong>
          </span>
        ) : (
          <span>not enrolled, sees {formatValue(row.value)}</span>
        )}
      </div>
      <p class="fst-exp-status">
        {tone === 'good' ? <CheckIcon /> : tone === 'bad' ? <AlertIcon /> : <InfoIcon />}
        <span>{statusText(row, previewing)}</span>
      </p>
      {row.state === 'missing' && <pre class="fst-pre">{`flagsmith.getExperimentFlag('${row.key}')`}</pre>}
    </li>
  );
}

const STATUS_NOTE: Record<ToolbarEvent['status'], string> = {
  sent: '',
  held: ' · held back: preview',
  off: ' · not sent: enableEvents is off',
  'no-identity': ' · not sent: no user identified',
};

function EventList({ events }: { events: ToolbarEvent[] }) {
  if (events.length === 0) {
    return (
      <div class="fst-empty">
        <p>
          <strong>No events yet</strong>
        </p>
        <p>
          Events appear here as your app sends them: exposures from <code>getExperimentFlag</code> and{' '}
          <code>trackExposureEvent</code>, and conversions from <code>trackEvent</code>.
        </p>
      </div>
    );
  }
  return (
    <ul class="fst-events">
      {events.map((event) => (
        <li class={`fst-event${event.status === 'sent' ? '' : ' is-unsent'}`} key={event.id}>
          <span class={`fst-chip fst-chip--${event.kind}`}>{event.kind === 'exposure' ? 'Exposure' : 'Event'}</span>
          <code>{event.name}</code>
          {event.value !== undefined && event.value !== null && <span class="fst-muted">= {String(event.value)}</span>}
          <span class="fst-event-meta">
            {time(event.at)} · {event.identifier ?? 'no identity'}
            {STATUS_NOTE[event.status]}
          </span>
        </li>
      ))}
    </ul>
  );
}
