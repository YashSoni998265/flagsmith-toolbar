import type { ToolbarState } from '../store';

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function EventsTab({ state }: { state: ToolbarState }) {
  if (state.events.length === 0) {
    return (
      <div class="fst-empty">
        <p>
          <strong>No Experimentation events yet</strong>
        </p>
        <p>
          Events appear here as your app sends them: exposures from <code>getExperimentFlag</code> and{' '}
          <code>trackExposureEvent</code>, and conversions from <code>trackEvent</code>. Start Flagsmith with{' '}
          <code>enableEvents: true</code> to send them.
        </p>
      </div>
    );
  }
  return (
    <ul class="fst-events">
      {state.events.map((event) => (
        <li class="fst-event" key={event.id}>
          <span class={`fst-chip fst-chip--${event.kind}`}>{event.kind === 'exposure' ? 'Exposure' : 'Event'}</span>
          <code>{event.name}</code>
          {event.value !== undefined && event.value !== null && <span class="fst-muted">= {String(event.value)}</span>}
          <span class="fst-event-meta">
            {time(event.at)} · {event.identifier ?? 'no identity'}
            {!event.sent && ' · not sent: Flagsmith was started without enableEvents'}
          </span>
        </li>
      ))}
    </ul>
  );
}
