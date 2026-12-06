import { describe, expect, it } from 'vitest';
import { normalizeForm, parseAnswers, parseSubscriberForm, validateFields } from '@/lib/form';
import type { FormField } from '@/lib/types';

const fields: FormField[] = [
  { id: 'f_name', type: 'short_text', label: { id: 'Nama', en: 'Name' }, help: { id: '', en: '' }, required: true, options: [] },
  { id: 'f_email', type: 'email', label: { id: 'Email', en: 'Email' }, help: { id: '', en: '' }, required: true, options: [] },
  { id: 'f_pick', type: 'single_choice', label: { id: 'Pilih', en: 'Pick' }, help: { id: '', en: '' }, required: false, options: [
    { value: 'a', label: { id: 'A', en: 'A' } },
    { value: 'b', label: { id: 'B', en: 'B' } },
  ] },
  { id: 'f_file', type: 'file', label: { id: 'Berkas', en: 'File' }, help: { id: '', en: '' }, required: true, options: [] },
];

function data(entries: [string, string | File][]) {
  const form = new FormData();
  for (const [key, value] of entries) form.append(key, value);
  return form;
}

describe('parseAnswers', () => {
  it('accepts a complete application and a webview file with an empty mime type', () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'sample.png', { type: '' });
    const parsed = parseAnswers(fields, data([
      ['field_f_name', 'Rani'],
      ['field_f_email', 'rani@example.com'],
      ['field_f_pick', 'a'],
      ['file_f_file', file],
    ]));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.answers.f_name).toBe('Rani');
      expect(parsed.uploads).toHaveLength(1);
    }
  });

  it('rejects a missing required file and an unknown choice', () => {
    expect(parseAnswers(fields, data([['field_f_name', 'Rani'], ['field_f_email', 'rani@example.com']]))).toMatchObject({ ok: false, error: 'file_required' });
    const file = new File([new Uint8Array([1])], 'a.png', { type: 'image/png' });
    expect(parseAnswers(fields, data([
      ['field_f_name', 'Rani'],
      ['field_f_email', 'rani@example.com'],
      ['field_f_pick', 'nope'],
      ['file_f_file', file],
    ]))).toMatchObject({ ok: false, error: 'invalid_field', fieldId: 'f_pick' });
  });
});

describe('parseSubscriberForm', () => {
  it('requires consent, a niche, and one username', () => {
    const form = data([
      ['email', 'Rani@Example.com'],
      ['country', 'id'],
      ['tier', 'nano'],
      ['gender', 'female'],
    ]);
    expect(parseSubscriberForm(form).ok && !(parseSubscriberForm(form) as { honeypot?: boolean }).honeypot).toBe(false);
    form.append('niches', 'beauty');
    form.append('username_instagram', '@rani');
    expect(parseSubscriberForm(form)).toMatchObject({ ok: false, error: 'consent_required' });
    form.append('consent', 'yes');
    const parsed = parseSubscriberForm(form);
    expect(parsed).toMatchObject({ ok: true, honeypot: false });
    if (parsed.ok && !parsed.honeypot) {
      expect(parsed.value.email).toBe('rani@example.com');
      expect(parsed.value.platforms).toEqual([{ platform: 'instagram', username: 'rani' }]);
    }
  });

  it('pretends a honeypot submission succeeded', () => {
    const form = data([['company', 'acme'], ['email', 'bot@example.com']]);
    expect(parseSubscriberForm(form)).toEqual({ ok: true, honeypot: true });
  });
});

describe('form structure', () => {
  it('drops broken fields and requires labels before publish', () => {
    expect(normalizeForm([{ id: 'Bad', type: 'short_text' }, { id: 'f_ok', type: 'short_text', label: { id: 'A', en: 'A' }, required: false }])).toHaveLength(1);
    const field = normalizeForm([{ id: 'f_ok', type: 'short_text', label: { id: '', en: 'A' } }])[0];
    expect(validateFields([field], 'publish')).toBe('field_label_required');
    expect(validateFields([], 'publish')).toBe('form_required');
    expect(validateFields([], 'save')).toBeNull();
  });
});
