/**
 * The flags each part of Pulseboard reads. Every one is a real Flagsmith flag
 * (see scripts/seed.mjs), except weekly_digest: the code reads it, but nobody
 * created it in Flagsmith. That's the mistake the toolbar's setup check catches.
 */
export const SHELL_FLAGS = ['announcement_bar', 'dark_mode', 'command_palette', 'support_chat'];
export const OVERVIEW_FLAGS = ['ai_insights', 'chart_style', 'kpi_cards', 'data_retention_days', 'realtime_updates', 'onboarding_checklist', 'weekly_digest'];
export const REPORTS_FLAGS = ['report_builder_v2', 'csv_export', 'scheduled_reports', 'funnel_step_limit', 'data_retention_days'];
export const TEAM_FLAGS = ['seat_limit', 'sso_login', 'audit_log', 'guest_access'];
export const BILLING_FLAGS = ['pricing_layout', 'annual_discount', 'trial_days', 'upi_autopay'];
export const SETTINGS_FLAGS = ['slack_integration', 'eu_data_residency', 'webhooks_v2', 'api_rate_limit'];

/** A flag's value as a number, or the fallback if it's missing or not a number. */
export function asNumber(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function asText(value: unknown, fallback = ''): string {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}

/** A flag's JSON value, or the fallback if it doesn't parse. A bad value never breaks the page. */
export function asJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
