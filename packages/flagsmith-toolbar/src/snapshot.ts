import { formatValue } from './overrides';
import { explainReason } from './reasons';
import type { FlagMap, Overrides, Persona } from './types';

export interface SnapshotInput {
  url: string;
  apiUrl?: string | null;
  environmentKey?: string | null;
  persona: Persona | null;
  identity?: string | null;
  /** The flags the app sees right now, your changes included. */
  flags: FlagMap;
  /** The flags as Flagsmith sent them. */
  serverFlags: FlagMap;
  overrides: Overrides;
  usedOnPage: string[];
  takenAt: Date;
}

const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

function describeUser(input: SnapshotInput): string {
  if (input.persona) {
    const traits = Object.entries(input.persona.traits ?? {})
      .map(([key, value]) => `${key}=${value}`)
      .join(', ');
    return `${input.persona.name}${traits ? ` (${traits})` : ''} — previewed with the toolbar`;
  }
  return input.identity ? `identity \`${input.identity}\`` : 'anonymous visitor';
}

/** The page's flag state as Markdown, ready to paste into a GitHub issue or Jira ticket. */
export function buildBugReport(input: SnapshotInput): string {
  const used = new Set(input.usedOnPage);
  const changed = Object.keys(input.overrides);
  const keys = Object.keys(input.flags).sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || a.localeCompare(b));

  const rows = keys.map((key) => {
    const flag = input.flags[key]!;
    let why = explainReason(flag.reason).label;
    if (input.overrides[key]) {
      const real = input.serverFlags[key];
      why += real ? ` (Flagsmith: ${real.enabled ? 'on' : 'off'}, ${formatValue(real.value)})` : '';
    }
    return `| \`${key}\` | ${flag.enabled ? 'on' : 'off'} | ${cell(formatValue(flag.value))} | ${cell(why)} | ${used.has(key) ? 'yes' : ''} |`;
  });

  return [
    '### Flagsmith flag state',
    '',
    `- **Page:** ${input.url}`,
    `- **Flagsmith:** ${input.apiUrl ?? 'unknown'}${input.environmentKey ? ` · environment \`${input.environmentKey}\`` : ''}`,
    `- **User:** ${describeUser(input)}`,
    `- **Changed in the toolbar:** ${changed.length ? changed.map((key) => `\`${key}\``).join(', ') : 'nothing'}`,
    `- **Captured:** ${input.takenAt.toISOString()}`,
    '',
    '| Flag | State | Value | Why | Used on this page |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '_Captured with Flagsmith Toolbar_',
  ].join('\n');
}
