import { z } from 'zod';
import { normalizeCriteria } from './criteria';
import { isCountry } from './countries';
import { isNiche } from './niches';
import { isTier } from './tiers';
import { validateFields } from './form';
import { CHOICE_TYPES, FIELD_TYPES, criteriaIsOpen, isGender, isPlatform, type FormField, type JobCriteria } from './types';
import type { JobInput } from './store/types';

const text = (max: number, min = 0) => z.string().trim().min(min).max(max);

const localized = (max: number, min = 0) => z.object({ id: text(max, min), en: text(max, min) });

const optionSchema = z.object({
  value: text(80, 1),
  label: localized(200, 1),
});

const fieldSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  type: z.enum(FIELD_TYPES),
  label: localized(200, 1),
  help: localized(300, 0).optional(),
  required: z.boolean().optional(),
  options: z.array(optionSchema).max(30).optional(),
}).superRefine((field, ctx) => {
  if (!CHOICE_TYPES.includes(field.type)) return;
  if (!field.options || field.options.length < 2) {
    ctx.addIssue({ code: 'custom', message: 'field_options_required', path: ['options'] });
  }
});

export const jobWriteSchema = z.object({
  title: localized(160, 1),
  description: localized(5000, 0).optional(),
  brand: text(80, 1),
  deadline: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
  compensation: localized(300, 0).optional(),
  form: z.array(fieldSchema).max(40),
  criteria: z.unknown().optional(),
});

export type JobWriteMode = 'save' | 'publish';

function criteriaRejected(raw: unknown, criteria: JobCriteria): boolean {
  if (raw == null) return false;
  if (typeof raw !== 'object') return true;
  const source = raw as Record<string, unknown>;
  const check = (key: keyof JobCriteria, accept: (value: string) => boolean, map?: (value: string) => string) => {
    const value = source[key];
    if (value == null) return false;
    if (!Array.isArray(value)) return true;
    const mapped = value.map((item) => (typeof item === 'string' && map ? map(item) : item));
    if (mapped.some((item) => typeof item !== 'string' || !accept(item))) return true;
    return mapped.length !== criteria[key].length;
  };
  return check('niches', isNiche)
    || check('platforms', isPlatform)
    || check('tiers', isTier)
    || check('genders', isGender)
    || check('countries', isCountry, (value) => value.toUpperCase());
}

/** One schema for the admin screen and the bot API. */
export function parseJobWrite(input: unknown, mode: JobWriteMode, confirmAll = false):
  { ok: true; value: Omit<JobInput, 'id'> } | { ok: false; error: string } {
  const parsed = jobWriteSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.message === 'field_options_required') return { ok: false, error: 'field_options_required' };
    const path = issue?.path ?? [];
    if (path[0] === 'brand') return { ok: false, error: 'brand_required' };
    if (path[0] === 'title') return { ok: false, error: 'title_required' };
    if (path[0] === 'form') return { ok: false, error: path.includes('label') || path.includes('options') ? 'field_label_required' : 'invalid_form' };
    return { ok: false, error: 'invalid_form' };
  }
  const ids = parsed.data.form.map((field) => field.id);
  if (new Set(ids).size !== ids.length) return { ok: false, error: 'invalid_form' };
  const criteria = normalizeCriteria(parsed.data.criteria ?? {});
  if (criteriaRejected(parsed.data.criteria, criteria)) return { ok: false, error: 'invalid_criteria' };
  const form: FormField[] = parsed.data.form.map((field) => ({
    id: field.id,
    type: field.type,
    label: field.label,
    help: field.help ?? { id: '', en: '' },
    required: field.required === true,
    options: CHOICE_TYPES.includes(field.type) ? (field.options ?? []) : [],
  }));
  const fieldError = validateFields(form, mode);
  if (fieldError) return { ok: false, error: fieldError };
  if (mode === 'publish' && criteriaIsOpen(criteria) && !confirmAll) return { ok: false, error: 'criteria_confirm' };
  return {
    ok: true,
    value: {
      title: parsed.data.title,
      description: parsed.data.description ?? { id: '', en: '' },
      brand: parsed.data.brand,
      deadline: parsed.data.deadline ?? null,
      compensation: parsed.data.compensation ?? { id: '', en: '' },
      form,
      criteria,
    },
  };
}
