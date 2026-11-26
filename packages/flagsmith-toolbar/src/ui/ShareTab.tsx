import { useState } from 'preact/hooks';
import type { ToolbarController } from '../controller';
import type { ToolbarState } from '../store';
import { copyText } from './hooks';
import { ClipboardIcon, LinkIcon } from './icons';

interface Props {
  controller: ToolbarController;
  state: ToolbarState;
}

export function ShareTab({ controller, state }: Props) {
  const [link, setLink] = useState('');
  const [linkStatus, setLinkStatus] = useState('');
  const [report, setReport] = useState('');
  const [reportStatus, setReportStatus] = useState('');
  const changed = Object.keys(state.overrides).length;
  const summary =
    [state.persona ? `viewing as ${state.persona.name}` : '', changed ? `${changed} changed flag${changed === 1 ? '' : 's'}` : '']
      .filter(Boolean)
      .join(' and ') || 'no changes yet, so it opens the page as normal';

  return (
    <div class="fst-stack">
      <section class="fst-card">
        <div class="fst-card-title">
          <LinkIcon /> Share this preview
        </div>
        <p>
          Copy a link that opens this page with the same user and flag changes ({summary}). Anyone who opens it with the
          toolbar enabled sees exactly what you see.
        </p>
        <button
          class="fst-btn fst-btn--primary"
          onClick={async () => {
            const url = controller.previewUrl();
            setLink(url);
            setLinkStatus((await copyText(url)) ? 'Link copied' : 'Copy the link below');
          }}
        >
          Copy preview link
        </button>
        {linkStatus && <span class="fst-status">{linkStatus}</span>}
        {link && (
          <p>
            <input class="fst-input fst-mono" readOnly value={link} aria-label="Preview link" onFocus={(event) => event.currentTarget.select()} />
          </p>
        )}
      </section>

      <section class="fst-card">
        <div class="fst-card-title">
          <ClipboardIcon /> Report a bug
        </div>
        <p>Copy every flag on this page, its value and why it has it, as a Markdown table for a GitHub issue or Jira ticket.</p>
        <button
          class="fst-btn fst-btn--primary"
          onClick={async () => {
            const markdown = controller.bugReport();
            setReport(markdown);
            setReportStatus((await copyText(markdown)) ? 'Copied as Markdown' : 'Copy the text below');
          }}
        >
          Copy bug report
        </button>
        {reportStatus && <span class="fst-status">{reportStatus}</span>}
        {report && <pre class="fst-pre">{report}</pre>}
      </section>
    </div>
  );
}
