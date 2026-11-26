/** Reason the toolbar gives a flag that you changed in the panel. */
export const OVERRIDE_REASON = 'TOOLBAR_OVERRIDE';

/** Flagsmith's name for the segment that holds identity overrides. */
const IDENTITY_OVERRIDES_SEGMENT = 'identity_overrides';
/** Flagsmith Experimentation enrols users through a hidden segment named like "experiment-1-rollout". */
const EXPERIMENT_SEGMENT = /^experiment-\d+-rollout$/;

export type ReasonKind =
  | 'static'
  | 'default'
  | 'segment'
  | 'identity'
  | 'split'
  | 'experiment'
  | 'override'
  | 'error'
  | 'missing'
  | 'other';

export interface Explanation {
  kind: ReasonKind;
  /** A few words for a badge, e.g. "Segment: Pro members". */
  label: string;
  /** One plain sentence for the details view. */
  detail: string;
}

/**
 * Splits a Flagsmith reason such as "TARGETING_MATCH; segment=Pro members"
 * into its code and parameters.
 */
export function parseReason(raw: string | null | undefined): { code: string; params: Record<string, string> } {
  if (!raw) return { code: '', params: {} };
  const [code = '', ...parts] = raw.split(';').map((part) => part.trim());
  const params: Record<string, string> = {};
  for (const part of parts) {
    const separator = part.indexOf('=');
    if (separator > 0) params[part.slice(0, separator).trim()] = part.slice(separator + 1).trim();
  }
  return { code: code.toUpperCase(), params };
}

/** Turns "50.0" into "50%". */
export function formatWeight(weight: string | undefined): string {
  if (!weight) return '';
  const value = Number(weight);
  if (!Number.isFinite(value)) return `${weight}%`;
  return `${Math.round(value * 10) / 10}%`;
}

/** Explains, in plain words, why a flag has its value. */
export function explainReason(raw: string | null | undefined): Explanation {
  const { code, params } = parseReason(raw);
  switch (code) {
    case 'STATIC':
      return {
        kind: 'static',
        label: 'No targeting',
        detail:
          "Nothing targets this flag for this user, so they get the environment's value. In a split test, this is the control value.",
      };
    case 'DEFAULT':
      return {
        kind: 'default',
        label: 'No rule matched',
        detail: "This flag has targeting rules, but none matched this user, so they get the environment's value.",
      };
    case 'TARGETING_MATCH': {
      const segment = params.segment;
      if (segment === IDENTITY_OVERRIDES_SEGMENT) {
        return {
          kind: 'identity',
          label: 'Set for this user',
          detail: 'An identity override in Flagsmith sets this flag for this exact user.',
        };
      }
      if (segment && EXPERIMENT_SEGMENT.test(segment)) {
        return {
          kind: 'experiment',
          label: 'Experiment: control group',
          detail: "This user is in a running experiment, in its control group, so they see the original version.",
        };
      }
      return {
        kind: 'segment',
        label: segment ? `Segment: ${segment}` : 'Segment match',
        detail: segment
          ? `This user is in the "${segment}" segment, and that segment overrides the flag.`
          : 'A segment override matched this user.',
      };
    }
    case 'SPLIT': {
      const weight = formatWeight(params.weight);
      return {
        kind: 'split',
        label: weight ? `Split test: ${weight} bucket` : 'Split test',
        detail: weight
          ? `A percentage split put this user in a ${weight} bucket. The bucket comes from their identity, so it stays the same on every visit.`
          : 'A percentage split put this user in this bucket.',
      };
    }
    case OVERRIDE_REASON:
      return {
        kind: 'override',
        label: 'Changed by you',
        detail: 'You changed this in the toolbar. Only your browser sees it, and nothing changed in Flagsmith.',
      };
    case 'ERROR':
      return {
        kind: 'error',
        label: 'Evaluation error',
        detail: params.code
          ? `Flagsmith could not evaluate this flag (${params.code}).`
          : 'Flagsmith could not evaluate this flag.',
      };
    case '':
      return {
        kind: 'missing',
        label: 'No reason sent',
        detail: 'Flagsmith did not send a reason. Reasons need Flagsmith 2.295 or newer and @flagsmith/flagsmith 12.6 or newer.',
      };
    default:
      return { kind: 'other', label: raw ?? '', detail: `Flagsmith reported: ${raw}` };
  }
}
