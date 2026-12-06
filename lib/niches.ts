// Content categories a subscriber can claim and a job can target.
// Labels live in messages/*/niche so both languages stay in the i18n files.

export const NICHES = [
  'beauty',
  'fashion',
  'food',
  'travel',
  'lifestyle',
  'parenting',
  'tech',
  'gaming',
  'fitness',
  'education',
  'finance',
  'entertainment',
  'automotive',
  'home',
] as const;

export type Niche = (typeof NICHES)[number];

export function isNiche(value: string): value is Niche {
  return (NICHES as readonly string[]).includes(value);
}
