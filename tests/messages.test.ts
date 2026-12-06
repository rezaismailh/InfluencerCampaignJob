import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { NICHES } from '@/lib/niches';
import { TIERS } from '@/lib/tiers';
import { GENDERS, PLATFORMS, FIELD_TYPES } from '@/lib/types';

function flat(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') return [prefix.slice(0, -1)];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => flat(child, `${prefix}${key}.`));
}

describe('messages', () => {
  const id = JSON.parse(readFileSync('messages/id.json', 'utf8'));
  const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));

  it('has the same keys in Indonesian and English', () => {
    expect(flat(id).sort()).toEqual(flat(en).sort());
  });

  it('names every niche, tier, platform, gender, and field type', () => {
    for (const key of NICHES) expect(id.niche[key], key).toBeTruthy();
    for (const key of TIERS) expect(id.tier[key], key).toBeTruthy();
    for (const key of PLATFORMS) expect(id.platform[key], key).toBeTruthy();
    for (const key of GENDERS) expect(id.gender[key], key).toBeTruthy();
    for (const key of FIELD_TYPES) expect(id.fieldType[key], key).toBeTruthy();
  });
});
