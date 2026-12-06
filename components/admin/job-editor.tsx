'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { newFieldId, newOptionValue } from '@/lib/form';
import { NICHES } from '@/lib/niches';
import { criteriaIsOpen, FIELD_TYPES, GENDERS, PLATFORMS, type FormField, type Job, type JobCriteria } from '@/lib/types';
import { TIERS, tierRange } from '@/lib/tiers';

type Values = {
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
  brand: string;
  deadline: string;
  compensationId: string;
  compensationEn: string;
  confirmAll: boolean;
};

export function JobEditor({
  job,
  countries,
  locale,
  error,
  action,
}: {
  job: Job | null;
  countries: { code: string; name: string }[];
  locale: string;
  error?: string;
  action: (formData: FormData) => void;
}) {
  const t = useTranslations('admin');
  const tErr = useTranslations('errors');
  const tType = useTranslations('fieldType');
  const tNiche = useTranslations('niche');
  const tPlatform = useTranslations('platform');
  const tTier = useTranslations('tier');
  const tGender = useTranslations('gender');
  const form = useForm<Values>({
    defaultValues: {
      titleId: job?.title.id ?? '',
      titleEn: job?.title.en ?? '',
      descriptionId: job?.description.id ?? '',
      descriptionEn: job?.description.en ?? '',
      brand: job?.brand ?? '',
      deadline: job?.deadline ?? '',
      compensationId: job?.compensation.id ?? '',
      compensationEn: job?.compensation.en ?? '',
      confirmAll: false,
    },
  });
  const [fields, setFields] = useState<FormField[]>(job?.form ?? []);
  const [criteria, setCriteria] = useState<JobCriteria>(job?.criteria ?? { niches: [], platforms: [], tiers: [], genders: [], countries: [] });
  const [addType, setAddType] = useState<FormField['type']>('short_text');
  const [countryQuery, setCountryQuery] = useState('');
  const [pending, startTransition] = useTransition();

  function toggle<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function addField() {
    const choice = addType === 'single_choice' || addType === 'multiple_choice' || addType === 'dropdown';
    setFields((current) => [...current, {
      id: newFieldId(),
      type: addType,
      label: { id: '', en: '' },
      help: { id: '', en: '' },
      required: false,
      options: choice ? [
        { value: newOptionValue(), label: { id: '', en: '' } },
        { value: newOptionValue(), label: { id: '', en: '' } },
      ] : [],
    }]);
  }

  function patchField(id: string, patch: Partial<FormField>) {
    setFields((current) => current.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  }

  function move(index: number, direction: -1 | 1) {
    setFields((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  return (
    <form
      data-testid="job-editor"
      className="space-y-6"
      onSubmit={form.handleSubmit((values, event) => {
        const intent = (event?.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'save';
        const body = new FormData();
        if (job) body.set('id', job.id);
        body.set('intent', intent);
        body.set('title_id', values.titleId);
        body.set('title_en', values.titleEn);
        body.set('description_id', values.descriptionId);
        body.set('description_en', values.descriptionEn);
        body.set('brand', values.brand);
        body.set('deadline', values.deadline);
        body.set('compensation_id', values.compensationId);
        body.set('compensation_en', values.compensationEn);
        body.set('confirm_all', values.confirmAll ? 'yes' : '');
        body.set('form_json', JSON.stringify(fields));
        body.set('criteria_json', JSON.stringify(criteria));
        body.set('locale', locale === 'en' ? 'en' : 'id');
        startTransition(() => { action(body); });
      })}
    >
      {error && <Alert tone="danger">{tErr.has(error as 'generic') ? tErr(error as 'generic') : tErr('generic')}</Alert>}
      <div className="grid gap-4">
        <Field htmlFor="title_id" label={t('titleId')}><Input id="title_id" {...form.register('titleId')} required /></Field>
        <Field htmlFor="title_en" label={t('titleEn')}><Input id="title_en" {...form.register('titleEn')} required /></Field>
        <Field htmlFor="brand" label={t('brand')}><Input id="brand" {...form.register('brand')} required /></Field>
        <Field htmlFor="deadline" label={t('deadline')}><Input id="deadline" type="date" {...form.register('deadline')} /></Field>
        <Field htmlFor="compensation_id" label={t('compensationId')}><Input id="compensation_id" {...form.register('compensationId')} /></Field>
        <Field htmlFor="compensation_en" label={t('compensationEn')}><Input id="compensation_en" {...form.register('compensationEn')} /></Field>
        <Field htmlFor="description_id" label={t('descriptionId')}><Textarea id="description_id" {...form.register('descriptionId')} /></Field>
        <Field htmlFor="description_en" label={t('descriptionEn')}><Textarea id="description_en" {...form.register('descriptionEn')} /></Field>
      </div>

      <section className="space-y-3" data-testid="form-builder">
        <h2 className="text-xl font-bold">{t('form')}</h2>
        {fields.map((field, index) => (
          <div key={field.id} className="space-y-3 rounded-2xl border border-garis bg-kertas p-4" data-testid="builder-field">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">{tType(field.type)}</p>
              <div className="flex gap-2">
                <button type="button" className="min-h-11 px-2 font-bold text-nila-800" onClick={() => move(index, -1)}>{t('up')}</button>
                <button type="button" className="min-h-11 px-2 font-bold text-nila-800" onClick={() => move(index, 1)}>{t('down')}</button>
                <button type="button" className="min-h-11 px-2 font-bold text-bahaya" onClick={() => setFields((current) => current.filter((item) => item.id !== field.id))}>{t('remove')}</button>
              </div>
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-nila-800" checked={field.required} onChange={(event) => patchField(field.id, { required: event.target.checked })} />
              {t('required')}
            </label>
            <Field label={t('labelId')}><Input value={field.label.id} onChange={(event) => patchField(field.id, { label: { ...field.label, id: event.target.value } })} /></Field>
            <Field label={t('labelEn')}><Input value={field.label.en} onChange={(event) => patchField(field.id, { label: { ...field.label, en: event.target.value } })} /></Field>
            <Field label={t('helpId')}><Input value={field.help.id} onChange={(event) => patchField(field.id, { help: { ...field.help, id: event.target.value } })} /></Field>
            <Field label={t('helpEn')}><Input value={field.help.en} onChange={(event) => patchField(field.id, { help: { ...field.help, en: event.target.value } })} /></Field>
            {(field.type === 'single_choice' || field.type === 'multiple_choice' || field.type === 'dropdown') && (
              <div className="space-y-2">
                <p className="font-bold">{t('options')}</p>
                {field.options.map((option, optionIndex) => (
                  <div key={option.value} className="grid gap-2 sm:grid-cols-2">
                    <Input aria-label={t('labelId')} value={option.label.id} onChange={(event) => {
                      const options = field.options.map((item, i) => i === optionIndex ? { ...item, label: { ...item.label, id: event.target.value } } : item);
                      patchField(field.id, { options });
                    }} />
                    <Input aria-label={t('labelEn')} value={option.label.en} onChange={(event) => {
                      const options = field.options.map((item, i) => i === optionIndex ? { ...item, label: { ...item.label, en: event.target.value } } : item);
                      patchField(field.id, { options });
                    }} />
                  </div>
                ))}
                <button type="button" className="min-h-11 font-bold text-nila-800" onClick={() => patchField(field.id, { options: [...field.options, { value: newOptionValue(), label: { id: '', en: '' } }] })}>{t('addOption')}</button>
              </div>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={addType} onChange={(event) => setAddType(event.target.value as FormField['type'])} className="max-w-xs">
            {FIELD_TYPES.map((type) => <option key={type} value={type}>{tType(type)}</option>)}
          </Select>
          <button type="button" data-testid="add-field" className="inline-flex min-h-11 items-center rounded-[14px] border border-nila-800 px-4 font-bold text-nila-800" onClick={addField}>{t('addField')}</button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t('criteria')}</h2>
        <p className="text-[15px] text-teks-redup">{t('criteriaHelp')}</p>
        <fieldset className="space-y-1">
          <legend className="font-bold">{t('criteria')}</legend>
          {NICHES.map((niche) => (
            <label key={niche} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-nila-800" checked={criteria.niches.includes(niche)} onChange={() => setCriteria({ ...criteria, niches: toggle(criteria.niches, niche) })} />
              {tNiche(niche)}
            </label>
          ))}
        </fieldset>
        <fieldset className="space-y-1">
          {PLATFORMS.map((platform) => (
            <label key={platform} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-nila-800" checked={criteria.platforms.includes(platform)} onChange={() => setCriteria({ ...criteria, platforms: toggle(criteria.platforms, platform) })} />
              {tPlatform(platform)}
            </label>
          ))}
        </fieldset>
        <fieldset className="space-y-1">
          {TIERS.map((tier) => (
            <label key={tier} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-nila-800" checked={criteria.tiers.includes(tier)} onChange={() => setCriteria({ ...criteria, tiers: toggle(criteria.tiers, tier) })} />
              {tTier(tier, { range: tierRange(tier, locale) })}
            </label>
          ))}
        </fieldset>
        <fieldset className="space-y-1">
          {GENDERS.map((gender) => (
            <label key={gender} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-nila-800" checked={criteria.genders.includes(gender)} onChange={() => setCriteria({ ...criteria, genders: toggle(criteria.genders, gender) })} />
              {tGender(gender)}
            </label>
          ))}
        </fieldset>
        <Field label={t('criteria')} hint={t('criteriaHelp')}>
          <Input value={countryQuery} onChange={(event) => setCountryQuery(event.target.value)} />
        </Field>
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-garis bg-kertas p-2">
          {countries.filter((country) => country.name.toLowerCase().includes(countryQuery.toLowerCase()) || country.code.includes(countryQuery.toUpperCase())).map((country) => (
            <label key={country.code} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 accent-nila-800" checked={criteria.countries.includes(country.code)} onChange={() => setCriteria({ ...criteria, countries: toggle(criteria.countries, country.code) })} />
              {country.name}
            </label>
          ))}
        </div>
        {criteriaIsOpen(criteria) && (
          <div className="space-y-2 rounded-xl border border-peringatan/30 bg-peringatan/10 p-3">
            <p>{t('criteriaAll')}</p>
            <label className="flex min-h-11 items-center gap-3 font-bold">
              <input type="checkbox" className="size-5 accent-nila-800" {...form.register('confirmAll')} />
              {t('confirmAll')}
            </label>
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="save" disabled={pending} className="inline-flex min-h-11 items-center rounded-[14px] border border-nila-800 px-5 font-bold text-nila-800">{t('save')}</button>
        <button type="submit" name="intent" value="publish" disabled={pending} data-testid="publish-job" className="inline-flex min-h-11 items-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('publish')}</button>
      </div>
    </form>
  );
}
