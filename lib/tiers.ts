// Follower tiers live here and only here. Subscribers pick a tier; matching compares the
// stored id. Bands are inclusive. 100_000 is macro, 1_000_000 is mega.
// Change the numbers here and the labels on every form follow.

export const TIERS = ['nano', 'micro', 'macro', 'mega'] as const;
export type Tier = (typeof TIERS)[number];

export type TierBand = { id: Tier; min: number; max: number | null };

export const TIER_BANDS: readonly TierBand[] = [
  { id: 'nano', min: 0, max: 9_999 },
  { id: 'micro', min: 10_000, max: 99_999 },
  { id: 'macro', min: 100_000, max: 999_999 },
  { id: 'mega', min: 1_000_000, max: null },
];

export function isTier(value: string): value is Tier {
  return (TIERS as readonly string[]).includes(value);
}

/** Bucket a follower count into a tier. Negative and NaN counts are nano. */
export function tierFor(followers: number): Tier {
  const n = Number.isFinite(followers) ? Math.floor(followers) : 0;
  for (let i = TIER_BANDS.length - 1; i >= 0; i--) {
    if (n >= TIER_BANDS[i].min) return TIER_BANDS[i].id;
  }
  return 'nano';
}

/** Human range for a tier, in the given locale's grouping ("10.000–99.999"). */
export function tierRange(tier: Tier, locale: string): string {
  const band = TIER_BANDS.find((b) => b.id === tier)!;
  const fmt = new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US');
  if (band.min === 0 && band.max != null) return `< ${fmt.format(band.max + 1)}`;
  if (band.max == null) return `≥ ${fmt.format(band.min)}`;
  return `${fmt.format(band.min)}–${fmt.format(band.max)}`;
}
