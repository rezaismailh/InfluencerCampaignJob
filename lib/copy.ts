import type { Localized } from './types';

export function pickLocale(value: Localized | null | undefined, locale: string): string {
  if (!value) return '';
  if (locale === 'en') return value.en || value.id || '';
  return value.id || value.en || '';
}

export function emptyLocalized(): Localized {
  return { id: '', en: '' };
}
