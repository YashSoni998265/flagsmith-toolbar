import type { SetupIssue } from '../checks';
import type { ToolbarController } from '../controller';
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon } from './icons';

/** The small "Setup OK" / "2 to fix" button in the panel header. */
export function SetupChip({ controller, issues, open }: { controller: ToolbarController; issues: SetupIssue[]; open: boolean }) {
  const toFix = issues.filter((issue) => issue.level !== 'tip');
  const problem = toFix.some((issue) => issue.level === 'problem');
  const tone = toFix.length === 0 ? 'ok' : problem ? 'problem' : 'warning';
  return (
    <button
      class={`fst-setup-chip fst-setup-chip--${tone}`}
      aria-expanded={open}
      aria-label={toFix.length ? `Setup check: ${toFix.length} to fix` : 'Setup check: no problems found'}
      title="Check this page's Flagsmith setup"
      onClick={() => controller.toggleSetup()}
    >
      {toFix.length ? <AlertIcon /> : <CheckIcon />}
      <span>{toFix.length ? `${toFix.length} to fix` : 'Setup OK'}</span>
    </button>
  );
}

const ICON = { problem: AlertIcon, warning: AlertIcon, tip: InfoIcon };

/** The list of setup findings, shown above the current tab. */
export function SetupList({ controller, issues }: { controller: ToolbarController; issues: SetupIssue[] }) {
  return (
    <section class="fst-setup" aria-label="Setup check">
      <div class="fst-setup-head">
        <strong>Setup check</strong>
        <button class="fst-icon-btn" aria-label="Close setup check" onClick={() => controller.toggleSetup()}>
          <CloseIcon />
        </button>
      </div>
      {issues.filter((issue) => issue.level !== 'tip').length === 0 && (
        <p class="fst-setup-ok">
          <CheckIcon /> No problems found with how this page uses Flagsmith.
        </p>
      )}
      <ul class="fst-issues">
        {issues.map((issue) => {
          const Icon = ICON[issue.level];
          return (
            <li class={`fst-issue fst-issue--${issue.level}`} key={issue.id}>
              <Icon />
              <div>
                <strong>{issue.title}</strong>
                <p>{issue.detail}</p>
                {issue.fix && <pre class="fst-pre">{issue.fix}</pre>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
