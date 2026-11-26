import type { EvaluationContextLike, IdentityContext, Persona, TraitValue } from './types';

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'user'
  );
}

/**
 * The evaluation context that makes Flagsmith evaluate flags for a persona.
 *
 * A persona with an `identifier` is a real identity, so its identity overrides
 * apply. Any traits are sent as transient, so they are never saved. A persona
 * without one becomes a transient identity: Flagsmith evaluates it live and
 * stores nothing.
 */
export function personaContext(base: EvaluationContextLike, persona: Persona): EvaluationContextLike {
  const traits = Object.fromEntries(
    Object.entries(persona.traits ?? {}).map(([key, value]) => [key, { value, transient: true }]),
  );
  const identity: IdentityContext = persona.identifier
    ? { identifier: persona.identifier, traits }
    : { identifier: `toolbar-preview-${slugify(persona.name)}`, transient: true, traits };
  return { ...base, identity };
}

/**
 * Parses traits typed one per line as key=value. Numbers and true/false keep
 * their type, so Flagsmith's numeric and boolean segment rules match.
 */
export function parseTraits(text: string): Record<string, TraitValue> {
  const traits: Record<string, TraitValue> = {};
  for (const line of text.split(/\r?\n/)) {
    const separator = line.indexOf('=');
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    const raw = line.slice(separator + 1).trim();
    if (!key) continue;
    if (raw === 'true' || raw === 'false') traits[key] = raw === 'true';
    else if (raw !== '' && Number.isFinite(Number(raw))) traits[key] = Number(raw);
    else traits[key] = raw;
  }
  return traits;
}

/** A deep copy of the app's own context, so it can be restored exactly. */
export function cloneContext(context: EvaluationContextLike): EvaluationContextLike {
  return JSON.parse(JSON.stringify(context ?? {}));
}
