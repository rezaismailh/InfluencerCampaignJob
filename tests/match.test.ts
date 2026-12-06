import { describe, expect, it } from 'vitest';
import { matchesCriteria } from '@/lib/match';
import { emptyCriteria, type JobCriteria, type Subscriber } from '@/lib/types';

function person(patch: Partial<Subscriber> = {}): Subscriber {
  return {
    id: 's',
    email: 'a@b.co',
    country: 'ID',
    region: 'Jakarta',
    niches: ['beauty'],
    platforms: [{ platform: 'instagram', username: 'rani' }],
    tier: 'nano',
    gender: 'female',
    locale: 'id',
    consentAt: '2026-01-01',
    confirmedAt: '2026-01-02',
    unsubscribedAt: null,
    ...patch,
  };
}

describe('matchesCriteria', () => {
  it('matches every confirmed subscriber when the job sets no target', () => {
    expect(matchesCriteria(person(), emptyCriteria())).toBe(true);
    expect(matchesCriteria(person({ country: 'US', tier: 'mega', niches: ['gaming'] }), emptyCriteria())).toBe(true);
  });

  it('rejects people who have not confirmed or who unsubscribed', () => {
    expect(matchesCriteria(person({ confirmedAt: null }), emptyCriteria())).toBe(false);
    expect(matchesCriteria(person({ unsubscribedAt: '2026-02-01' }), emptyCriteria())).toBe(false);
  });

  it('requires every filled dimension, and any overlap inside a dimension', () => {
    const criteria: JobCriteria = {
      niches: ['beauty', 'food'],
      platforms: ['instagram', 'tiktok'],
      tiers: ['nano', 'micro'],
      genders: ['female'],
      countries: ['ID', 'SG'],
    };
    expect(matchesCriteria(person({ niches: ['food', 'travel'], platforms: [{ platform: 'tiktok', username: 'rani' }] }), criteria)).toBe(true);
    expect(matchesCriteria(person({ niches: ['gaming'] }), criteria)).toBe(false);
    expect(matchesCriteria(person({ platforms: [{ platform: 'youtube', username: 'rani' }] }), criteria)).toBe(false);
    expect(matchesCriteria(person({ tier: 'macro' }), criteria)).toBe(false);
    expect(matchesCriteria(person({ gender: 'male' }), criteria)).toBe(false);
    expect(matchesCriteria(person({ country: 'US' }), criteria)).toBe(false);
  });

  it('ignores region because matching is by country only', () => {
    expect(matchesCriteria(person({ region: 'Bandung' }), { ...emptyCriteria(), countries: ['ID'] })).toBe(true);
  });
});
