import { describe, expect, it } from 'vitest';
import { tierFor, tierRange, TIER_BANDS } from '@/lib/tiers';

describe('tierFor', () => {
  it('uses the configured inclusive bands', () => {
    expect(tierFor(0)).toBe('nano');
    expect(tierFor(9_999)).toBe('nano');
    expect(tierFor(10_000)).toBe('micro');
    expect(tierFor(99_999)).toBe('micro');
    expect(tierFor(100_000)).toBe('macro');
    expect(tierFor(999_999)).toBe('macro');
    expect(tierFor(1_000_000)).toBe('mega');
    expect(tierFor(5_000_000)).toBe('mega');
  });

  it('treats junk counts as nano', () => {
    expect(tierFor(Number.NaN)).toBe('nano');
    expect(tierFor(-20)).toBe('nano');
  });

  it('formats ranges from the same bands', () => {
    expect(tierRange('nano', 'en')).toBe('< 10,000');
    expect(tierRange('micro', 'id')).toBe('10.000–99.999');
    expect(tierRange('mega', 'en')).toBe('≥ 1,000,000');
    expect(TIER_BANDS.map((band) => band.id)).toEqual(['nano', 'micro', 'macro', 'mega']);
  });
});
