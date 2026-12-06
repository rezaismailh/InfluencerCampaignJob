import { z } from 'zod';
import { isCountry } from './countries';
import { isNiche } from './niches';
import { isTier, type Tier } from './tiers';
import {
  CHOICE_TYPES,
  isFieldType,
  isGender,
  isPlatform,
  type FieldOption,
  type FormField,
  type Gender,
  type Localized,
  type PlatformAccount,
} from './types';

const FIELD_ID = /^[a-z][a-z0-9_]{1,40}$/;
const emailSchema = z.string().trim().max(200).email();
function validEmail(value: string): boolean {
  return emailSchema.safeParse(value).success;
}
const PHONE = /^\+?[0-9][0-9\s().-]{6,20}$/;
const HANDLE = /^@?[A-Za-z0-9._]{1,40}$/;

export type Answers = Record<string, string | string[]>;

export type ParsedUpload = { fieldId: string; file: File };

export type ApplyResult =
  | { ok: true; answers: Answers; uploads: ParsedUpload[] }
  | { ok: false; error: 'required_field' | 'invalid_field' | 'file_required' | 'file_too_large' | 'file_type'; fieldId?: string };

const MAX_FILE = 5 * 1024 * 1024;
const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'video/mp4': 'mp4',
};
const ALLOWED_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf', 'mp4']);

function localized(value: unknown): Localized {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    id: typeof raw.id === 'string' ? raw.id : '',
    en: typeof raw.en === 'string' ? raw.en : '',
  };
}

function option(value: unknown): FieldOption | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.value !== 'string' || !raw.value.trim()) return null;
  return { value: raw.value.trim().slice(0, 80), label: localized(raw.label) };
}

/** Drop broken fields so a bad JSON blob cannot crash a page. */
export function normalizeForm(value: unknown): FormField[] {
  if (!Array.isArray(value)) return [];
  const fields: FormField[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    if (typeof raw.id !== 'string' || !FIELD_ID.test(raw.id) || seen.has(raw.id)) continue;
    if (typeof raw.type !== 'string' || !isFieldType(raw.type)) continue;
    seen.add(raw.id);
    const options = Array.isArray(raw.options) ? raw.options.map(option).filter((o): o is FieldOption => !!o).slice(0, 30) : [];
    fields.push({
      id: raw.id,
      type: raw.type,
      label: localized(raw.label),
      help: localized(raw.help),
      required: raw.required === true,
      options,
    });
    if (fields.length >= 40) break;
  }
  return fields;
}

export type FieldError = 'field_label_required' | 'field_options_required' | 'form_required';

export function validateFields(fields: FormField[], intent: 'save' | 'publish'): FieldError | null {
  if (intent === 'publish' && fields.length === 0) return 'form_required';
  for (const field of fields) {
    if (!field.label.id.trim() || !field.label.en.trim()) return 'field_label_required';
    if (CHOICE_TYPES.includes(field.type)) {
      if (field.options.length < 2) return 'field_options_required';
      if (field.options.some((o) => !o.label.id.trim() || !o.label.en.trim())) return 'field_label_required';
    }
  }
  return null;
}

function textOf(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export function validUrlOrHandle(raw: string): boolean {
  if (/^https?:\/\/\S+$/i.test(raw)) {
    try {
      const url = new URL(raw);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return HANDLE.test(raw);
}

export function fileExtension(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ALLOWED_EXT.has(ext)) return ext === 'jpeg' ? 'jpg' : ext;
  const fromMime = MIME_EXT[file.type];
  return fromMime ?? null;
}

export function parseAnswers(fields: FormField[], formData: FormData): ApplyResult {
  const answers: Answers = {};
  const uploads: ParsedUpload[] = [];
  for (const field of fields) {
    if (field.type === 'file') {
      const file = formData.get(`file_${field.id}`);
      const present = file instanceof File && file.size > 0 && file.name !== '';
      if (!present) {
        if (field.required) return { ok: false, error: 'file_required', fieldId: field.id };
        continue;
      }
      if (file.size > MAX_FILE) return { ok: false, error: 'file_too_large', fieldId: field.id };
      if (!fileExtension(file)) return { ok: false, error: 'file_type', fieldId: field.id };
      uploads.push({ fieldId: field.id, file });
      continue;
    }
    if (field.type === 'multiple_choice') {
      const selected = formData.getAll(`field_${field.id}`).filter((v): v is string => typeof v === 'string' && v.length > 0);
      const allowed = new Set(field.options.map((o) => o.value));
      if (selected.some((v) => !allowed.has(v))) return { ok: false, error: 'invalid_field', fieldId: field.id };
      if (field.required && selected.length === 0) return { ok: false, error: 'required_field', fieldId: field.id };
      answers[field.id] = selected;
      continue;
    }
    const raw = textOf(formData, `field_${field.id}`);
    if (!raw) {
      if (field.required) return { ok: false, error: 'required_field', fieldId: field.id };
      answers[field.id] = '';
      continue;
    }
    if (field.type === 'short_text' && raw.length > 200) return { ok: false, error: 'invalid_field', fieldId: field.id };
    if (field.type === 'long_text' && raw.length > 5000) return { ok: false, error: 'invalid_field', fieldId: field.id };
    if (field.type === 'email' && !validEmail(raw)) return { ok: false, error: 'invalid_field', fieldId: field.id };
    if (field.type === 'phone' && !PHONE.test(raw)) return { ok: false, error: 'invalid_field', fieldId: field.id };
    if (field.type === 'url' && !validUrlOrHandle(raw)) return { ok: false, error: 'invalid_field', fieldId: field.id };
    if (field.type === 'number') {
      const normalized = raw.replace(/\s/g, '').replace(',', '.');
      if (!/^-?\d+(\.\d+)?$/.test(normalized)) return { ok: false, error: 'invalid_field', fieldId: field.id };
      answers[field.id] = normalized;
      continue;
    }
    if (field.type === 'single_choice' || field.type === 'dropdown') {
      if (!field.options.some((o) => o.value === raw)) return { ok: false, error: 'invalid_field', fieldId: field.id };
    }
    answers[field.id] = raw;
  }
  return { ok: true, answers, uploads };
}

export function displayAnswer(value: string | string[] | undefined, field: FormField, locale: string): string {
  if (value == null) return '';
  const labelOf = (optionValue: string) => {
    const option = field.options.find((o) => o.value === optionValue);
    if (!option) return optionValue;
    return locale === 'en' ? option.label.en || option.label.id : option.label.id || option.label.en;
  };
  if (Array.isArray(value)) return value.map(labelOf).filter(Boolean).join(', ');
  if (field.type === 'single_choice' || field.type === 'dropdown') return labelOf(value);
  return value;
}

export type SubscriberInput = {
  email: string;
  country: string;
  region: string;
  niches: string[];
  platforms: PlatformAccount[];
  tier: Tier;
  gender: Gender;
  locale: 'id' | 'en';
};

export type SubscriberParse =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; value: SubscriberInput }
  | { ok: false; error: string };

export function parseSubscriberForm(formData: FormData): SubscriberParse {
  if (String(formData.get('company') ?? '').trim()) return { ok: true, honeypot: true };
  const email = textOf(formData, 'email').toLowerCase();
  if (!validEmail(email)) return { ok: false, error: 'invalid_email' };
  const country = textOf(formData, 'country').toUpperCase();
  if (!isCountry(country)) return { ok: false, error: 'country_required' };
  const region = textOf(formData, 'region');
  if (region.length > 80) return { ok: false, error: 'region_invalid' };
  const niches = [...new Set(formData.getAll('niches').filter((v): v is string => typeof v === 'string').filter(isNiche))];
  if (!niches.length) return { ok: false, error: 'niche_required' };
  const platforms: PlatformAccount[] = [];
  for (const platform of ['instagram', 'tiktok', 'youtube'] as const) {
    const raw = textOf(formData, `username_${platform}`).replace(/^@+/, '');
    if (!raw) continue;
    if (!/^[A-Za-z0-9._]{1,40}$/.test(raw)) return { ok: false, error: 'username_invalid' };
    if (!isPlatform(platform)) continue;
    platforms.push({ platform, username: raw });
  }
  if (!platforms.length) return { ok: false, error: 'platform_required' };
  const tier = textOf(formData, 'tier');
  if (!isTier(tier)) return { ok: false, error: 'tier_required' };
  const gender = textOf(formData, 'gender');
  if (!isGender(gender)) return { ok: false, error: 'gender_required' };
  if (formData.get('consent') !== 'yes') return { ok: false, error: 'consent_required' };
  const localeRaw = textOf(formData, 'locale');
  const locale = localeRaw === 'en' ? 'en' : 'id';
  return { ok: true, honeypot: false, value: { email, country, region, niches, platforms, tier, gender, locale } };
}

export function newFieldId(): string {
  return `f_${Math.random().toString(36).slice(2, 10)}`;
}

export function newOptionValue(): string {
  return `o_${Math.random().toString(36).slice(2, 8)}`;
}
