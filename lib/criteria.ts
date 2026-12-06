import { isCountry } from './countries';
import { isNiche } from './niches';
import { isTier } from './tiers';
import { emptyCriteria, isGender, isPlatform, type JobCriteria } from './types';

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export function normalizeCriteria(value: unknown): JobCriteria {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    niches: [...new Set(strings(raw.niches).filter(isNiche))],
    platforms: [...new Set(strings(raw.platforms).filter(isPlatform))],
    tiers: [...new Set(strings(raw.tiers).filter(isTier))],
    genders: [...new Set(strings(raw.genders).filter(isGender))],
    countries: [...new Set(strings(raw.countries).map((c) => c.toUpperCase()).filter(isCountry))],
  };
}

export function parseCriteriaJson(raw: string): { ok: true; criteria: JobCriteria } | { ok: false; error: 'invalid_criteria' } {
  try {
    return { ok: true, criteria: normalizeCriteria(JSON.parse(raw)) };
  } catch {
    return { ok: false, error: 'invalid_criteria' };
  }
}

export { emptyCriteria };
