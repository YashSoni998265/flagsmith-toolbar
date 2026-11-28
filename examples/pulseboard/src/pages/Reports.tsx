import { useFlags } from '@flagsmith/flagsmith/react';
import { CalendarClock, ChevronDown, Download, Lock, Play, Sparkles } from 'lucide-react';
import { workspace } from '../account';
import { Avatar, Badge, Card, FlagTag, Locked, PageHeader } from '../components/ui';
import { funnel, savedReports, topCountries, whole } from '../data';
import { REPORTS_FLAGS, asNumber } from '../flags';
import { toast } from '../toast';

export function Reports() {
  const flags = useFlags(REPORTS_FLAGS);
  const limit = Math.max(2, asNumber(flags.funnel_step_limit.value, 3));
  const retention = asNumber(flags.data_retention_days.value, 30);
  const scheduled = flags.scheduled_reports.enabled;

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={
          <>
            Funnels and saved reports. {workspace.name} keeps {retention} days of data. <FlagTag name="data_retention_days" />
          </>
        }
      >
        <FlagTag name="scheduled_reports" />
        {scheduled ? (
          <button className="button" type="button" onClick={() => toast('Scheduled: the first email goes out Monday at 9:00.')}>
            <CalendarClock size={15} aria-hidden="true" /> Schedule
          </button>
        ) : (
          <button className="button" type="button" disabled title="Scheduled reports are on Enterprise">
            <Lock size={13} aria-hidden="true" /> Schedule
          </button>
        )}
        <FlagTag name="csv_export" />
        {flags.csv_export.enabled ? (
          <button className="button button--primary" type="button" onClick={() => exportFunnel(limit)}>
            <Download size={15} aria-hidden="true" /> Export CSV
          </button>
        ) : (
          <button className="button" type="button" disabled title="CSV export is on Pro">
            <Lock size={13} aria-hidden="true" /> Export CSV
          </button>
        )}
      </PageHeader>

      {flags.report_builder_v2.enabled ? <NewBuilder /> : <ClassicBuilder />}

      <Card title="Signup funnel" subtitle={`Up to ${limit} steps on your plan`} flags={['funnel_step_limit']}>
        <ol className="funnel">
          {funnel.slice(0, limit).map((step, index) => {
            const share = step.value / funnel[0].value;
            const fromPrevious = index ? step.value / funnel[index - 1].value : 1;
            return (
              <li key={step.name}>
                <span className="funnel-step">{index + 1}</span>
                <div className="funnel-body">
                  <div className="funnel-line">
                    <strong>{step.name}</strong>
                    <span>
                      {whole.format(step.value)} · {index ? `${Math.round(fromPrevious * 100)}% of the step before` : 'everyone'}
                    </span>
                  </div>
                  <span className="bar bar--tall">
                    <span style={{ width: `${Math.max(share * 100, 1.5)}%` }} />
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
        {limit < funnel.length && (
          <Locked plan="Pro">
            Your funnel has {funnel.length} steps, but your plan shows {limit}. Pro shows up to 10.
          </Locked>
        )}
      </Card>

      <Card title="Saved reports" subtitle={`${savedReports.length} reports`}>
        <table className="table">
          <thead>
            <tr>
              <th>Report</th>
              <th>Owner</th>
              <th>Updated</th>
              <th>Schedule</th>
            </tr>
          </thead>
          <tbody>
            {savedReports.map((report) => (
              <tr key={report.name}>
                <td>
                  <strong>{report.name}</strong>
                </td>
                <td>
                  <span className="person">
                    <Avatar name={report.owner} size={22} /> {report.owner}
                  </span>
                </td>
                <td className="muted">{report.updated}</td>
                <td className="muted">{scheduled ? (report.schedule ?? 'Not scheduled') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function NewBuilder() {
  const preview = topCountries.slice(0, 4);
  return (
    <Card
      className="builder builder--new"
      title={
        <>
          <Sparkles size={16} aria-hidden="true" /> Build a report
        </>
      }
      subtitle="Say what you want to see. Pulseboard draws it as you type."
      flags={['report_builder_v2']}
      actions={<Badge tone="brand">New builder · Early access</Badge>}
    >
      <div className="sentence">
        Show <Chip>New signups</Chip> by <Chip>Country</Chip> for <Chip>Last 30 days</Chip>
        <button className="button button--primary button--small" type="button" onClick={() => toast('Report saved as "Signups by country".')}>
          Save report
        </button>
      </div>
      <div className="preview-bars">
        {preview.map((country) => (
          <div key={country.name} className="preview-bar">
            <span style={{ height: `${(country.share / preview[0].share) * 100}%` }} />
            <small>
              {country.flag} {country.short}
            </small>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Chip({ children }: { children: string }) {
  return (
    <button className="chip" type="button" onClick={() => toast(`Pick a different "${children}" in the full builder.`)}>
      {children} <ChevronDown size={13} aria-hidden="true" />
    </button>
  );
}

function ClassicBuilder() {
  return (
    <Card className="builder" title="Build a report" subtitle="Pick an event, a breakdown and a period" flags={['report_builder_v2']}>
      <form
        className="classic"
        onSubmit={(event) => {
          event.preventDefault();
          toast('Report ready: 6,120 new signups, broken down by country.');
        }}
      >
        <label>
          Event
          <select defaultValue="signups">
            <option value="signups">New signups</option>
            <option value="active">Daily active users</option>
            <option value="subscribed">Subscribed</option>
          </select>
        </label>
        <label>
          Breakdown
          <select defaultValue="country">
            <option value="country">Country</option>
            <option value="plan">Plan</option>
            <option value="device">Device</option>
          </select>
        </label>
        <label>
          Period
          <select defaultValue="30">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
        <button className="button button--primary" type="submit">
          <Play size={14} aria-hidden="true" /> Run report
        </button>
      </form>
    </Card>
  );
}

/** Downloads the funnel steps this plan can see as signup-funnel.csv. */
function exportFunnel(limit: number) {
  const steps = funnel.slice(0, limit);
  const rows: (string | number)[][] = [
    ['Step', 'Users', 'Share of the step before', 'Share of all visitors'],
    ...steps.map((step, index) => [
      step.name,
      step.value,
      index ? `${Math.round((step.value / steps[index - 1].value) * 100)}%` : '100%',
      `${((step.value / steps[0].value) * 100).toFixed(1)}%`,
    ]),
  ];
  const quote = (cell: string | number) => (/[",\n]/.test(String(cell)) ? `"${String(cell).replace(/"/g, '""')}"` : String(cell));
  const csv = rows.map((row) => row.map(quote).join(',')).join('\n') + '\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'signup-funnel.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
  toast(`Downloaded signup-funnel.csv (${steps.length} steps)`);
}
