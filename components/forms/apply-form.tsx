'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { parseAnswers } from '@/lib/form';
import { pickLocale } from '@/lib/copy';
import { cn } from '@/lib/cn';
import type { FormField } from '@/lib/types';

const choiceClass = 'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-garis bg-kertas px-3 text-base has-[:checked]:border-nila-800 has-[:checked]:bg-nila-50';

export function ApplyForm({
  slug,
  fields,
  locale,
  error,
  fieldId,
  preview = false,
}: {
  slug: string;
  fields: FormField[];
  locale: string;
  error?: string;
  fieldId?: string;
  preview?: boolean;
}) {
  const t = useTranslations('job');
  const tSub = useTranslations('subscribe');
  const tErr = useTranslations('errors');
  const { register } = useForm();
  const [client, setClient] = useState<{ error: string; fieldId?: string } | null>(null);
  const shown = preview ? null : client ?? (error ? { error, fieldId } : null);
  const labelFor = (id?: string) => {
    const field = fields.find((item) => item.id === id);
    return field ? pickLocale(field.label, locale) : '';
  };
  const message = shown
    ? (tErr.has(shown.error as 'generic') ? tErr(shown.error as 'generic', { label: labelFor(shown.fieldId) }) : tErr('generic'))
    : '';

  return (
    <form
      action={preview ? undefined : '/api/apply'}
      method="post"
      encType="multipart/form-data"
      data-testid={preview ? 'form-preview' : 'apply-form'}
      className="space-y-8"
      onSubmit={(event) => {
        if (preview) {
          event.preventDefault();
          return;
        }
        const parsed = parseAnswers(fields, new FormData(event.currentTarget));
        if (!parsed.ok) {
          event.preventDefault();
          setClient({ error: parsed.error, fieldId: parsed.fieldId });
        }
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="locale" value={locale === 'en' ? 'en' : 'id'} />
      {!preview && (
        <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label>{tSub('company')}<input name="company" tabIndex={-1} autoComplete="off" /></label>
        </div>
      )}
      {shown && <Alert tone="danger">{message}</Alert>}
      {fields.map((field, index) => {
        const label = pickLocale(field.label, locale) || t('untitled');
        const help = pickLocale(field.help, locale);
        const id = `field-${field.id}`;
        const invalid = shown?.fieldId === field.id;
        return (
          <Field
            key={field.id}
            htmlFor={id}
            label={<><span className="mr-2 text-teks-redup tabular">{index + 1}</span>{label}</>}
            hint={help || (field.type === 'file' ? t('fileHint') : field.required ? undefined : t('optional'))}
            error={invalid ? message : undefined}
          >
            {field.type === 'long_text' && <Textarea id={id} {...register(`field_${field.id}`)} required={field.required && !preview} maxLength={5000} aria-invalid={invalid} />}
            {field.type === 'short_text' && <Input id={id} {...register(`field_${field.id}`)} required={field.required && !preview} maxLength={200} autoComplete="name" aria-invalid={invalid} />}
            {field.type === 'email' && <Input id={id} type="email" autoComplete="email" {...register(`field_${field.id}`)} required={field.required && !preview} aria-invalid={invalid} />}
            {field.type === 'phone' && <Input id={id} type="tel" autoComplete="tel" inputMode="tel" {...register(`field_${field.id}`)} required={field.required && !preview} placeholder="+62" aria-invalid={invalid} />}
            {field.type === 'url' && <Input id={id} type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder={t('placeholderUrl')} {...register(`field_${field.id}`)} required={field.required && !preview} aria-invalid={invalid} />}
            {field.type === 'number' && <Input id={id} type="text" inputMode="decimal" {...register(`field_${field.id}`)} required={field.required && !preview} aria-invalid={invalid} />}
            {field.type === 'dropdown' && (
              <Select id={id} name={`field_${field.id}`} defaultValue="" required={field.required && !preview} aria-invalid={invalid}>
                <option value="">{t('choose')}</option>
                {field.options.map((option) => <option key={option.value} value={option.value}>{pickLocale(option.label, locale)}</option>)}
              </Select>
            )}
            {field.type === 'single_choice' && (
              <div className="space-y-2">
                {field.options.map((option) => (
                  <label key={option.value} className={choiceClass}>
                    <input type="radio" name={`field_${field.id}`} value={option.value} required={field.required && !preview} className="size-5 accent-nila-800" />
                    {pickLocale(option.label, locale)}
                  </label>
                ))}
              </div>
            )}
            {field.type === 'multiple_choice' && (
              <div className="space-y-2">
                {field.options.map((option) => (
                  <label key={option.value} className={choiceClass}>
                    <input type="checkbox" name={`field_${field.id}`} value={option.value} className="size-5 accent-nila-800" />
                    {pickLocale(option.label, locale)}
                  </label>
                ))}
              </div>
            )}
            {field.type === 'file' && (
              <Input id={id} name={`file_${field.id}`} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,video/mp4,.jpg,.jpeg,.png,.webp,.pdf,.mp4" required={field.required && !preview} aria-invalid={invalid} />
            )}
          </Field>
        );
      })}
      {!preview && (
        <button type="submit" className={cn('inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-nila-800 px-5 text-[15px] font-bold text-gading')}>
          {t('apply')}
        </button>
      )}
    </form>
  );
}
