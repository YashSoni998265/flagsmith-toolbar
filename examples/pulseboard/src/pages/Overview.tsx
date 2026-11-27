import { useFlags } from '@flagsmith/flagsmith/react';
import { CircleCheck, Circle, Lightbulb, Lock, Mail, PauseCircle, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { workspace } from '../account';
import { Chart, Sparkline, chartStyle } from '../components/Chart';
import { Badge, Card, Delta, FlagTag, PageHeader, Segmented } from '../components/ui';
import { DEFAULT_KPIS, KPIS, RANGES, dailyActiveUsers, insights, lastDays, topCountries, topPages, whole } from '../data';
import { OVERVIEW_FLAGS, asJson, asNumber } from '../flags';
import { toast } from '../toast';

export function Overview() {
  const flags = useFlags(OVERVIEW_FLAGS);
  const retention = asNumber(flags.data_retention_days.value, 30);
  const [range, setRange] = useState(30);
  // A plan with less history (say, when you view as a Free user) can't show a longer range.
  const days = Math.min(range, retention);
  const kpis = asJson<unknown>(flags.kpi_cards.value, DEFAULT_KPIS);
  const cards = (Array.isArray(kpis) ? kpis : DEFAULT_KPIS).filter((key): key is string => typeof key === 'string' && key in KPIS).slice(0, 6);
  const style = chartStyle(flags.chart_style.value);

  return (
    <>
      <PageHeader title="Overview" subtitle={`How ${workspace.name} is doing over the last ${days} days`}>
        <Live enabled={flags.realtime_updates.enabled} />
        <div className="with-tag">
          <Segmented
            label="Date range"
            value={days}
            onChange={setRange}
            options={RANGES.map(({ days: option, label }) => ({
              value: option,
              disabled: option > retention,
              title: option > retention ? `Your plan keeps ${retention} days of data` : undefined,
              label: option > retention ? (
                <>
                  <Lock size={11} aria-hidden="true" /> {label}
                </>
              ) : (
                label
              ),
            }))}
          />
          <FlagTag name="data_retention_days" />
        </div>
      </PageHeader>

      {flags.ai_insights.enabled && <AiInsights />}

      {flags.onboarding_checklist.enabled && <Onboarding />}

      <div className="section-label">
        Key numbers <FlagTag name="kpi_cards" />
      </div>
      <div className="kpis">
        {cards.map((key) => {
          const kpi = KPIS[key];
          const change = kpi.change(days);
          const good = change >= 0 === (kpi.goodWhen === 'up');
          return (
            <div className="kpi" key={key}>
              <span className="kpi-label">{kpi.label}</span>
              <div className="kpi-main">
                <strong className="kpi-value">{kpi.value(days)}</strong>
                <Sparkline values={kpi.spark(days)} tone={good ? 'good' : 'bad'} />
              </div>
              <div className="kpi-foot">
                <Delta change={change} goodWhen={kpi.goodWhen} />
                <span className="kpi-vs">vs previous {days} days</span>
              </div>
            </div>
          );
        })}
      </div>

      <Card title="Daily active users" subtitle={`${whole.format(lastDays(dailyActiveUsers, 1)[0].value)} yesterday`} flags={['chart_style']} className="chart-card">
        <Chart points={lastDays(dailyActiveUsers, days)} style={style} label="Daily active users" />
      </Card>

      {flags.weekly_digest.enabled && (
        <section className="digest">
          <span className="digest-icon">
            <Mail size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Get this dashboard every Monday</strong>
            <p>A short email with your key numbers and anything unusual from the week.</p>
          </div>
          <FlagTag name="weekly_digest" />
          <button className="button button--primary" type="button" onClick={() => toast('Weekly digest is on. The first one arrives Monday at 9:00.')}>
            Turn on weekly digest
          </button>
        </section>
      )}

      <div className="two-col">
        <Card title="Top pages" subtitle="Most viewed this period">
          <table className="table">
            <thead>
              <tr>
                <th>Page</th>
                <th className="num">Views</th>
                <th className="num">Change</th>
              </tr>
            </thead>
            <tbody>
              {topPages.map((page) => (
                <tr key={page.path}>
                  <td className="mono">{page.path}</td>
                  <td className="num">{whole.format(page.views)}</td>
                  <td className="num">
                    <Delta change={page.change} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Where users are" subtitle="Share of active users">
          <ul className="countries">
            {topCountries.map((country) => (
              <li key={country.name}>
                <span className="country-name">
                  <span aria-hidden="true">{country.flag}</span> {country.name}
                </span>
                <span className="bar">
                  <span style={{ width: `${(country.share / topCountries[0].share) * 100}%` }} />
                </span>
                <span className="num">{Math.round(country.share * 100)}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

function Live({ enabled }: { enabled: boolean }) {
  const [count, setCount] = useState(128);
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => setCount((value) => Math.min(180, Math.max(96, value + Math.round((Math.random() - 0.5) * 9)))), 2200);
    return () => clearInterval(timer);
  }, [enabled]);
  return (
    <span className={`live${enabled ? '' : ' live--off'}`}>
      {enabled ? <span className="live-dot" aria-hidden="true" /> : <PauseCircle size={14} aria-hidden="true" />}
      {enabled ? `${count} people online now` : 'Live view paused'}
      <FlagTag name="realtime_updates" />
    </span>
  );
}

function Onboarding() {
  const steps = [
    { label: 'Add the Pulseboard snippet to your site', done: true },
    { label: 'Invite your team', done: true },
    { label: 'Build your first funnel', done: false, to: '/reports' },
    { label: 'Send alerts to Slack', done: false, to: '/settings' },
  ];
  const done = steps.filter((step) => step.done).length;
  return (
    <Card className="onboarding" title={`Finish setting up ${workspace.name}`} subtitle={`${done} of ${steps.length} done`} flags={['onboarding_checklist']}>
      <div className="progress" aria-hidden="true">
        <span style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="steps">
        {steps.map((step) => (
          <li key={step.label} className={step.done ? 'is-done' : ''}>
            {step.done ? <CircleCheck size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
            {step.to && !step.done ? <Link to={step.to}>{step.label}</Link> : <span>{step.label}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function AiInsights() {
  const icons = { up: TrendingUp, down: TrendingDown, neutral: Lightbulb } as const;
  return (
    <Card
      className="ai-card"
      title={
        <>
          <Sparkles size={16} aria-hidden="true" /> AI Insights
        </>
      }
      subtitle="What changed this week, in plain words"
      flags={['ai_insights']}
      actions={<Badge tone="brand">Beta</Badge>}
    >
      <ul className="insights">
        {insights.map((insight) => {
          const Icon = icons[insight.tone as keyof typeof icons];
          return (
            <li key={insight.title} className={`insight insight--${insight.tone}`}>
              <span className="insight-icon">
                <Icon size={15} aria-hidden="true" />
              </span>
              <div>
                <strong>{insight.title}</strong>
                <p>{insight.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <form
        className="ask"
        onSubmit={(event) => {
          event.preventDefault();
          toast('AI Insights is part of the demo, so it can’t answer yet.');
        }}
      >
        <Sparkles size={14} aria-hidden="true" />
        <input placeholder="Ask a question about your data…" aria-label="Ask AI Insights a question" />
      </form>
    </Card>
  );
}
