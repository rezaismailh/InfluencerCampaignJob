'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { parseAnswers } from '@/lib/form';
import { pickLocale } from '@/lib/copy';
import type { FormField } from '@/lib/types';

export function ApplyForm({
  slug,
  fields,
  locale,
  error,
  fieldId,
}: {
  slug: string;
  fields: FormField[];
  locale: string;
  error?: string;
  fieldId?: string;
}) {
  const t = useTranslations('job');
  const tSub = useTranslations('subscribe');
  const tErr = useTranslations('errors');
  const { register } = useForm();
  const [client, setClient] = useState<{ error: string; fieldId?: string } | null>(null);
  const shown = client ?? (error ? { error, fieldId } : null);
  const labelFor = (id?: string) => {
    const field = fields.find((item) => item.id === id);
    return field ? pickLocale(field.label, locale) : '';
  };

  return (
    <form
      action="/api/apply"
      method="post"
      encType="multipart/form-data"
      data-testid="apply-form"
      className="space-y-4"
      onSubmit={(event) => {
        const parsed = parseAnswers(fields, new FormData(event.currentTarget));
        if (!parsed.ok) {
          event.preventDefault();
          setClient({ error: parsed.error, fieldId: parsed.fieldId });
        }
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="locale" value={locale === 'en' ? 'en' : 'id'} />
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label>{tSub('company')}<input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {shown && (
        <Alert tone="danger">
          {tErr.has(shown.error as 'generic') ? tErr(shown.error as 'generic', { label: labelFor(shown.fieldId) }) : tErr('generic')}
        </Alert>
      )}
      {fields.map((field) => {
        const label = pickLocale(field.label, locale);
        const help = pickLocale(field.help, locale);
        const id = `field-${field.id}`;
        return (
          <Field key={field.id} htmlFor={id} label={<>{label}{!field.required && <span className="ml-2 font-medium text-teks-redup">({t('optional')})</span>}</>} hint={help || (field.type === 'file' ? t('fileHint') : undefined)}>
            {field.type === 'long_text' && <Textarea id={id} {...register(`field_${field.id}`)} required={field.required} maxLength={5000} />}
            {field.type === 'short_text' && <Input id={id} {...register(`field_${field.id}`)} required={field.required} maxLength={200} />}
            {field.type === 'email' && <Input id={id} type="email" autoComplete="email" {...register(`field_${field.id}`)} required={field.required} />}
            {field.type === 'phone' && <Input id={id} type="tel" autoComplete="tel" inputMode="tel" {...register(`field_${field.id}`)} required={field.required} />}
            {field.type === 'url' && <Input id={id} type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" {...register(`field_${field.id}`)} required={field.required} />}
            {field.type === 'number' && <Input id={id} type="text" inputMode="decimal" {...register(`field_${field.id}`)} required={field.required} />}
            {field.type === 'dropdown' && (
              <Select id={id} name={`field_${field.id}`} defaultValue="" required={field.required}>
                <option value="" />
                {field.options.map((option) => <option key={option.value} value={option.value}>{pickLocale(option.label, locale)}</option>)}
              </Select>
            )}
            {field.type === 'single_choice' && (
              <div className="space-y-1">
                {field.options.map((option) => (
                  <label key={option.value} className="flex min-h-11 items-center gap-3">
                    <input type="radio" name={`field_${field.id}`} value={option.value} required={field.required} className="size-5 accent-nila-800" />
                    {pickLocale(option.label, locale)}
                  </label>
                ))}
              </div>
            )}
            {field.type === 'multiple_choice' && (
              <div className="space-y-1">
                {field.options.map((option) => (
                  <label key={option.value} className="flex min-h-11 items-center gap-3">
                    <input type="checkbox" name={`field_${field.id}`} value={option.value} className="size-5 accent-nila-800" />
                    {pickLocale(option.label, locale)}
                  </label>
                ))}
              </div>
            )}
            {field.type === 'file' && (
              <Input id={id} name={`file_${field.id}`} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,video/mp4,.jpg,.jpeg,.png,.webp,.pdf,.mp4" required={field.required} />
            )}
          </Field>
        );
      })}
      <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">
        {t('apply')}
      </button>
    </form>
  );
}
