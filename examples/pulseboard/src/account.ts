import type { Persona } from 'flagsmith-toolbar';
import users from './demo-users.json';

export type Plan = 'free' | 'pro' | 'enterprise';

/** The account this browser is signed in as. A pretend login: a real app would get it from its session. */
export const signedIn = users.signedIn;

export const workspace = {
  name: signedIn.traits.company,
  plan: signedIn.traits.plan as Plan,
  ageDays: signedIn.traits.workspace_age_days,
};

export const PLAN_NAMES: Record<Plan, string> = { free: 'Free', pro: 'Pro', enterprise: 'Enterprise' };

/**
 * The toolbar's "View as" list. Customers are real Flagsmith identities, so View as
 * uses the traits Flagsmith has stored for them. Personas are made up from traits
 * and never saved.
 */
export const personas: Persona[] = [
  ...users.customers.map(({ name, description, identifier }) => ({ name, description, identifier })),
  ...users.personas.map(({ name, description, traits }) => ({ name, description, traits })),
];

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
