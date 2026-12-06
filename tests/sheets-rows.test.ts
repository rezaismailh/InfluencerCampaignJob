import { describe, expect, it } from 'vitest';
import { desiredHeaders, mergeHeaders, responseRecord, rowForHeaders } from '@/lib/sheets/rows';
import type { FormField, ResponseRow } from '@/lib/types';

const fields: FormField[] = [
  { id: 'f_name', type: 'short_text', label: { id: 'Nama', en: 'Name' }, help: { id: '', en: '' }, required: true, options: [] },
  { id: 'f_file', type: 'file', label: { id: 'Berkas', en: 'File' }, help: { id: '', en: '' }, required: false, options: [] },
];

describe('sheet rows', () => {
  it('keeps existing columns and appends new fields at the end', () => {
    const desired = desiredHeaders(fields);
    const existing = ['submitted_at', 'response_id', 'locale', 'Name [f_name]'];
    expect(mergeHeaders(existing, desired)).toEqual([...existing, 'File [f_file]']);
  });

  it('aligns a response to the header keys', () => {
    const response: ResponseRow = {
      id: 'r1',
      jobId: 'j',
      answers: { f_name: 'Rani' },
      fileLinks: [{ fieldId: 'f_file', url: 'https://files/a.png', name: 'a.png' }],
      locale: 'id',
      sheetStatus: 'pending',
      sheetError: null,
      sheetAttempts: 0,
      createdAt: '2026-12-06T00:00:00.000Z',
    };
    const headers = desiredHeaders(fields);
    const row = rowForHeaders(headers, responseRecord(response, fields));
    expect(row[0]).toBe(response.createdAt);
    expect(row[1]).toBe('r1');
    expect(row[3]).toBe('Rani');
    expect(row[4]).toBe('https://files/a.png');
  });
});
