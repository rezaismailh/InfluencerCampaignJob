import { displayAnswer } from '@/lib/form';
import type { FormField, ResponseRow } from '@/lib/types';

export const BASE_HEADERS = ['submitted_at', 'response_id', 'locale'] as const;

export function fieldHeader(field: FormField): string {
  const label = (field.label.en || field.label.id || field.id).replace(/[\[\]]/g, '');
  return `${label} [${field.id}]`;
}

export function headerKey(header: string): string {
  const match = header.match(/\[([a-z][a-z0-9_]{1,40})\]\s*$/);
  return match ? match[1] : header;
}

/** Keep existing column order. Append fields the sheet does not have yet. */
export function mergeHeaders(existing: string[], desired: string[]): string[] {
  const next = [...existing];
  for (const header of desired) {
    if (!next.includes(header)) next.push(header);
  }
  return next.length ? next : [...desired];
}

export function desiredHeaders(fields: FormField[]): string[] {
  return [...BASE_HEADERS, ...fields.map(fieldHeader)];
}

export function responseRecord(response: ResponseRow, fields: FormField[]): Record<string, string> {
  const record: Record<string, string> = {
    submitted_at: response.createdAt,
    response_id: response.id,
    locale: response.locale,
  };
  for (const field of fields) {
    if (field.type === 'file') {
      record[field.id] = response.fileLinks
        .filter((link) => link.fieldId === field.id)
        .map((link) => link.url)
        .join(' ');
    } else {
      record[field.id] = displayAnswer(response.answers[field.id], field, 'en');
    }
  }
  return record;
}

export function rowForHeaders(headers: string[], record: Record<string, string>): string[] {
  return headers.map((header) => record[headerKey(header)] ?? '');
}
