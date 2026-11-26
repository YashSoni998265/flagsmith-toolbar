import { useEffect, useRef } from 'preact/hooks';
import { compareFlags, type CompareRow } from '../compare';
import type { ToolbarController } from '../controller';
import { formatValue } from '../overrides';
import { explainReason } from '../reasons';
import type { CompareSubject, ToolbarState } from '../store';
import type { ToolbarFlag } from '../types';
import { CompareIcon } from './icons';

interface Props {
  controller: ToolbarController;
  state: ToolbarState;
}

function shortLabel(controller: ToolbarController, subject: CompareSubject): string {
  if (subject === 'page') return 'This page';
  if (subject === 'anonymous') return 'Anonymous';
  return controller.subjectLabel(subject).split('·')[0]!.trim();
}

export function CompareTab({ controller, state }: Props) {
  const subjects = controller.compareSubjects();
  const { compareA: a, compareB: b, compareStatus: status } = state;
  const opened = useRef(false);

  // Compare when the tab opens, and again whenever "This page" changes (you flip a flag, view as
  // someone else, or Flagsmith's flags arrive). Effects run a frame late, so read the latest
  // picks from the store rather than from this render.
  useEffect(() => {
    const latest = controller.store.get();
    const usesPage = latest.compareA === 'page' || latest.compareB === 'page';
    const first = !opened.current;
    opened.current = true;
    if (usesPage || (first && latest.compareStatus !== 'done')) void controller.compare(latest.compareA, latest.compareB);
  }, [state.serverFlags, state.overrides]);

  const comparison = state.compareResult ? compareFlags(state.compareResult.a, state.compareResult.b) : null;
  const total = comparison ? comparison.differ.length + comparison.same.length : 0;
  const labelA = shortLabel(controller, a);
  const labelB = shortLabel(controller, b);

  return (
    <div class="fst-stack">
      <div class="fst-card fst-compare-pick">
        <Picker id="fst-compare-a" label="User A" value={a} subjects={subjects} onChange={(next) => void controller.pickCompare('a', next)} />
        <button class="fst-icon-btn fst-swap" aria-label="Swap users A and B" title="Swap" onClick={() => void controller.swapCompare()}>
          <CompareIcon />
        </button>
        <Picker id="fst-compare-b" label="User B" value={b} subjects={subjects} onChange={(next) => void controller.pickCompare('b', next)} />
      </div>

      {status === 'loading' && (
        <p class="fst-loading">
          <span class="fst-spinner" aria-hidden="true" /> Asking Flagsmith about both users…
        </p>
      )}
      {status === 'error' && <p class="fst-error">{state.compareError}</p>}

      {comparison && status !== 'error' && (
        <>
          <p class="fst-compare-summary" role="status">
            {comparison.differ.length === 0 ? (
              <>
                <strong>{labelA}</strong> and <strong>{labelB}</strong> see the same {total} flags.
              </>
            ) : (
              <>
                <strong>
                  {comparison.differ.length} of {total} flags
                </strong>{' '}
                differ between {labelA} and {labelB}.
              </>
            )}
          </p>
          {comparison.differ.length > 0 && (
            <ul class="fst-list">
              {comparison.differ.map((row) => (
                <CompareItem key={row.key} row={row} labelA={labelA} labelB={labelB} />
              ))}
            </ul>
          )}
          {comparison.same.length > 0 && (
            <details class="fst-same">
              <summary>Same for both ({comparison.same.length})</summary>
              <div class="fst-chips">
                {comparison.same.map((row) => (
                  <code class="fst-chip">{row.key}</code>
                ))}
              </div>
            </details>
          )}
        </>
      )}

      <p class="fst-note">
        Flagsmith evaluates each user live, with its real segments, splits and experiments. Users without an identity are
        transient, so nothing is saved and your page doesn't change.
      </p>
    </div>
  );
}

function Picker({
  id,
  label,
  value,
  subjects,
  onChange,
}: {
  id: string;
  label: string;
  value: CompareSubject;
  subjects: Array<{ id: CompareSubject; label: string }>;
  onChange: (value: CompareSubject) => void;
}) {
  return (
    <div class="fst-picker">
      <label class="fst-label" for={id}>
        {label}
      </label>
      <select id={id} class="fst-input fst-select" value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {subjects.map((subject) => (
          <option value={subject.id}>{subject.label}</option>
        ))}
      </select>
    </div>
  );
}

function CompareItem({ row, labelA, labelB }: { row: CompareRow; labelA: string; labelB: string }) {
  return (
    <li class="fst-flag fst-compare-row">
      <div class="fst-compare-key">
        <code>{row.key}</code>
      </div>
      <Side label={labelA} flag={row.a} />
      <Side label={labelB} flag={row.b} />
    </li>
  );
}

function Side({ label, flag }: { label: string; flag: ToolbarFlag | undefined }) {
  if (!flag) {
    return (
      <div class="fst-side">
        <span class="fst-side-label">{label}</span>
        <span class="fst-muted">Not sent for this user</span>
      </div>
    );
  }
  const why = explainReason(flag.reason);
  return (
    <div class="fst-side">
      <span class="fst-side-label" title={label}>
        {label}
      </span>
      <span class={`fst-state${flag.enabled ? ' is-on' : ''}`}>{flag.enabled ? 'On' : 'Off'}</span>
      <span class="fst-side-value" title={formatValue(flag.value)}>
        {formatValue(flag.value)}
      </span>
      <span class={`fst-reason fst-reason--${why.kind}`} title={why.detail}>
        {why.label}
      </span>
    </div>
  );
}
