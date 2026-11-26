import type { Persona } from 'flagsmith-toolbar';

/**
 * Ready-made users for the toolbar's "View as" tab. Each one exercises a
 * different rule in the seeded Flagsmith project (see scripts/seed.mjs).
 */
export const personas: Persona[] = [
  {
    name: 'Priya · Pro member · India',
    description: 'Matches both segments: free delivery and the Pro headline.',
    traits: { country: 'IN', plan: 'pro' },
  },
  {
    name: 'Arjun · Free plan · US',
    description: 'Matches no segment, so he gets the defaults.',
    traits: { country: 'US', plan: 'free' },
  },
  {
    name: 'Meera · Pro member · UK',
    description: 'Pro headline, but no free delivery outside India.',
    traits: { country: 'GB', plan: 'pro' },
  },
  {
    name: 'Asha · Beta tester',
    description: 'A real identity with an override that turns on the new checkout.',
    identifier: 'asha-beta-tester',
  },
];
