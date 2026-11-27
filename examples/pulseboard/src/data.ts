/**
 * Pulseboard's demo data: a year of daily numbers for one workspace, generated
 * from a fixed seed so every reload (and every video take) shows the same charts.
 */

export interface Point {
  date: Date;
  value: number;
}

const DAY = 86_400_000;
const TODAY = new Date(new Date().setHours(0, 0, 0, 0));

function random(seed: number) {
  // mulberry32: small, fast, deterministic.
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function series(days: number, { base, growth, weekly, noise, seed }: { base: number; growth: number; weekly: number; noise: number; seed: number }): Point[] {
  const next = random(seed);
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(TODAY.getTime() - (days - 1 - index) * DAY);
    const weekend = date.getDay() === 0 || date.getDay() === 6 ? 1 - weekly : 1;
    const trend = base * Math.exp(growth * index);
    // A launch bump about three weeks ago.
    const launch = index > days - 24 && index < days - 14 ? 1.09 : 1;
    const value = trend * weekend * launch * (1 + (next() - 0.5) * noise);
    return { date, value: Math.round(value) };
  });
}

export const dailyActiveUsers = series(730, { base: 6400, growth: 0.0019, weekly: 0.22, noise: 0.09, seed: 11 });
export const dailySignups = series(730, { base: 210, growth: 0.0014, weekly: 0.3, noise: 0.25, seed: 29 });

export const RANGES = [
  { days: 7, label: '7D' },
  { days: 30, label: '30D' },
  { days: 90, label: '90D' },
  { days: 365, label: '1Y' },
];

export function lastDays(points: Point[], days: number): Point[] {
  return points.slice(-days);
}

/** The total or average over the last `days`, and its change against the period before. */
export function periodChange(points: Point[], days: number, mode: 'sum' | 'average') {
  const current = points.slice(-days);
  const previous = points.slice(-2 * days, -days);
  const total = (list: Point[]) => list.reduce((sum, point) => sum + point.value, 0);
  const now = mode === 'sum' ? total(current) : total(current) / current.length;
  const before = mode === 'sum' ? total(previous) : total(previous) / previous.length;
  return { value: now, change: before ? (now - before) / before : 0 };
}

export const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const whole = new Intl.NumberFormat('en');
export const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

export interface Kpi {
  label: string;
  value: (days: number) => string;
  change: (days: number) => number;
  spark: (days: number) => number[];
  /** A change in this direction is good news. */
  goodWhen: 'up' | 'down';
}

const rate = (base: number, days: number) => base + Math.sin(days) * 0.12;

/** Every card the kpi_cards flag can ask for. */
export const KPIS: Record<string, Kpi> = {
  active_users: {
    label: 'Daily active users',
    value: (days) => whole.format(Math.round(periodChange(dailyActiveUsers, days, 'average').value)),
    change: (days) => periodChange(dailyActiveUsers, days, 'average').change,
    spark: (days) => lastDays(dailyActiveUsers, Math.max(days, 14)).map((point) => point.value),
    goodWhen: 'up',
  },
  new_signups: {
    label: 'New signups',
    value: (days) => whole.format(periodChange(dailySignups, days, 'sum').value),
    change: (days) => periodChange(dailySignups, days, 'sum').change,
    spark: (days) => lastDays(dailySignups, Math.max(days, 14)).map((point) => point.value),
    goodWhen: 'up',
  },
  conversion_rate: {
    label: 'Trial to paid',
    value: (days) => `${rate(4.6, days).toFixed(1)}%`,
    change: (days) => 0.064 + Math.cos(days) * 0.01,
    spark: (days) => lastDays(dailySignups, Math.max(days, 14)).map((point, index) => point.value * 0.02 + index * 0.05),
    goodWhen: 'up',
  },
  retention_d30: {
    label: '30-day retention',
    value: (days) => `${rate(41.2, days).toFixed(1)}%`,
    change: () => -0.021,
    spark: (days) => lastDays(dailyActiveUsers, Math.max(days, 14)).map((point, index) => point.value - index * 25),
    goodWhen: 'up',
  },
  sessions: {
    label: 'Sessions',
    value: (days) => compact.format(periodChange(dailyActiveUsers, days, 'sum').value * 3.2),
    change: (days) => periodChange(dailyActiveUsers, days, 'sum').change * 1.1,
    spark: (days) => lastDays(dailyActiveUsers, Math.max(days, 14)).map((point) => point.value * 3.2),
    goodWhen: 'up',
  },
  avg_session: {
    label: 'Avg. session',
    value: () => '6m 12s',
    change: () => 0.031,
    spark: (days) => lastDays(dailySignups, Math.max(days, 14)).map((point) => 300 + (point.value % 40)),
    goodWhen: 'up',
  },
};

export const DEFAULT_KPIS = ['active_users', 'new_signups', 'conversion_rate', 'retention_d30'];

export const topPages = [
  { path: '/pricing', views: 18_420, change: 0.12 },
  { path: '/docs/getting-started', views: 14_210, change: 0.06 },
  { path: '/blog/funnels-10-steps', views: 9_870, change: 0.41 },
  { path: '/signup', views: 7_330, change: -0.03 },
  { path: '/integrations', views: 4_120, change: 0.02 },
];

export const topCountries = [
  { name: 'India', short: 'India', flag: '🇮🇳', share: 0.34 },
  { name: 'United States', short: 'US', flag: '🇺🇸', share: 0.22 },
  { name: 'Germany', short: 'Germany', flag: '🇩🇪', share: 0.09 },
  { name: 'United Kingdom', short: 'UK', flag: '🇬🇧', share: 0.08 },
  { name: 'Brazil', short: 'Brazil', flag: '🇧🇷', share: 0.06 },
];

export const insights = [
  { tone: 'up', title: 'Signups from India rose 18%', detail: 'Since Tuesday’s launch post. Most came through /blog/funnels-10-steps.' },
  { tone: 'down', title: 'Android checkout dropped 0.6 pts', detail: 'Only on Android 15, starting Friday. Worth a look before the weekend.' },
  { tone: 'neutral', title: '34% leave at "Create a project"', detail: 'The biggest drop in your signup funnel. Users who watch the 60s video finish twice as often.' },
];

export const funnel = [
  { name: 'Visited the site', value: 48_210 },
  { name: 'Signed up', value: 6_120 },
  { name: 'Created a project', value: 3_980 },
  { name: 'Invited a teammate', value: 1_720 },
  { name: 'Subscribed', value: 690 },
];

export const savedReports = [
  { name: 'Weekly active users by plan', owner: 'Aarav Shah', updated: '2 hours ago', schedule: 'Mondays, 9:00' },
  { name: 'Signup funnel, last 30 days', owner: 'Neha Kapoor', updated: 'Yesterday', schedule: 'Daily, 8:00' },
  { name: 'Retention by signup week', owner: 'Vikram Rao', updated: '3 days ago', schedule: null },
  { name: 'Pricing page experiment', owner: 'Aarav Shah', updated: 'Last week', schedule: null },
];

export const members = [
  { name: 'Aarav Shah', email: 'aarav@brightpath.dev', role: 'Admin', active: 'Now' },
  { name: 'Neha Kapoor', email: 'neha@brightpath.dev', role: 'Member', active: '12 minutes ago' },
  { name: 'Vikram Rao', email: 'vikram@brightpath.dev', role: 'Member', active: 'Yesterday' },
];

export const auditLog = [
  { who: 'Neha Kapoor', what: 'changed the retention of "Signup funnel"', when: '10:42' },
  { who: 'Aarav Shah', what: 'invited vikram@brightpath.dev', when: 'Yesterday' },
  { who: 'Vikram Rao', what: 'created the API key "ci-export"', when: 'Mon' },
];
