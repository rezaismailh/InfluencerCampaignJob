'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Copy, GripVertical, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Textarea } from '@/components/ui/field';
import { ApplyForm } from '@/components/forms/apply-form';
import { newFieldId, newOptionValue } from '@/lib/form';
import { NICHES } from '@/lib/niches';
import { criteriaIsOpen, FIELD_TYPES, GENDERS, PLATFORMS, type FormField, type Job, type JobCriteria } from '@/lib/types';
import { TIERS, tierRange } from '@/lib/tiers';
import { cn } from '@/lib/cn';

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

const iconButton = 'inline-flex size-11 items-center justify-center rounded-xl text-teks-redup hover:bg-latar hover:text-teks';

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
  const [openId, setOpenId] = useState<string | null>(null);
  const [criteria, setCriteria] = useState<JobCriteria>(job?.criteria ?? { niches: [], platforms: [], tiers: [], genders: [], countries: [] });
  const [addType, setAddType] = useState<FormField['type']>('short_text');
  const [menu, setMenu] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [countryQuery, setCountryQuery] = useState('');
  const [pending, startTransition] = useTransition();

  function toggle<T extends string>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function addField(type = addType) {
    const choice = type === 'single_choice' || type === 'multiple_choice' || type === 'dropdown';
    const id = newFieldId();
    setFields((current) => [...current, {
      id,
      type,
      label: { id: '', en: '' },
      help: { id: '', en: '' },
      required: false,
      options: choice ? [
        { value: newOptionValue(), label: { id: '', en: '' } },
        { value: newOptionValue(), label: { id: '', en: '' } },
      ] : [],
    }]);
    setOpenId(id);
    setAddType(type);
    setMenu(false);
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

  function moveTo(from: number, to: number) {
    if (from === to) return;
    setFields((current) => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function duplicate(index: number) {
    const source = fields[index];
    const id = newFieldId();
    const copy: FormField = {
      ...source,
      id,
      label: { ...source.label },
      help: { ...source.help },
      options: source.options.map((option) => ({ ...option, value: newOptionValue(), label: { ...option.label } })),
    };
    setFields((current) => {
      const next = [...current];
      next.splice(index + 1, 0, copy);
      return next;
    });
    setOpenId(id);
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
      <form
        data-testid="job-editor"
        className="space-y-8"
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
        <div className="grid gap-4 sm:grid-cols-2">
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
          {fields.map((field, index) => {
            const open = openId === field.id;
            const title = (locale === 'en' ? field.label.en : field.label.id) || field.label.id || field.label.en;
            return (
              <div
                key={field.id}
                data-testid="builder-field"
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => { if (dragIndex != null) moveTo(dragIndex, index); setDragIndex(null); }}
                className={cn('rounded-2xl border border-garis bg-kertas', dragIndex === index && 'opacity-60')}
              >
                <div className="flex items-center gap-1 pr-2">
                  <span className="inline-flex size-11 cursor-grab items-center justify-center text-teks-redup" aria-hidden><GripVertical className="size-4" /></span>
                  <button type="button" className="flex min-h-11 flex-1 items-center gap-2 text-left" onClick={() => setOpenId(open ? null : field.id)} aria-expanded={open}>
                    <span className="text-[13px] text-teks-redup">{index + 1}</span>
                    <span className="font-semibold">{title || t('newQuestion')}</span>
                    <span className="text-[13px] text-teks-redup">{tType(field.type)}</span>
                  </button>
                  <button type="button" className={iconButton} aria-label={t('up')} onClick={() => move(index, -1)}><ChevronUp className="size-4" /></button>
                  <button type="button" className={iconButton} aria-label={t('down')} onClick={() => move(index, 1)}><ChevronDown className="size-4" /></button>
                  <button type="button" className={iconButton} aria-label={t('duplicate')} onClick={() => duplicate(index)}><Copy className="size-4" /></button>
                  <button type="button" className={cn(iconButton, 'hover:text-bahaya')} aria-label={t('remove')} onClick={() => setFields((current) => current.filter((item) => item.id !== field.id))}><Trash2 className="size-4" /></button>
                </div>
                {open && (
                  <div className="space-y-4 border-t border-garis px-4 py-4">
                    <label className="flex min-h-11 items-center gap-3">
                      <input type="checkbox" className="size-5 accent-nila-800" checked={field.required} onChange={(event) => patchField(field.id, { required: event.target.checked })} />
                      {t('required')}
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label={t('labelId')}><Input value={field.label.id} onChange={(event) => patchField(field.id, { label: { ...field.label, id: event.target.value } })} /></Field>
                      <Field label={t('labelEn')}><Input value={field.label.en} onChange={(event) => patchField(field.id, { label: { ...field.label, en: event.target.value } })} /></Field>
                      <Field label={t('helpId')}><Input value={field.help.id} onChange={(event) => patchField(field.id, { help: { ...field.help, id: event.target.value } })} /></Field>
                      <Field label={t('helpEn')}><Input value={field.help.en} onChange={(event) => patchField(field.id, { help: { ...field.help, en: event.target.value } })} /></Field>
                    </div>
                    {(field.type === 'single_choice' || field.type === 'multiple_choice' || field.type === 'dropdown') && (
                      <div className="space-y-2">
                        <p className="font-semibold">{t('options')}</p>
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
                        <button type="button" className="min-h-11 font-semibold text-nila-800" onClick={() => patchField(field.id, { options: [...field.options, { value: newOptionValue(), label: { id: '', en: '' } }] })}>{t('addOption')}</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div className="relative">
            <button type="button" data-testid="add-field" className="inline-flex min-h-11 items-center rounded-2xl border border-dashed border-nila-800 px-4 font-semibold text-nila-800" onClick={() => addField()}>{t('addField')}</button>
            <button type="button" className="ml-2 inline-flex min-h-11 items-center px-3 font-semibold text-nila-800" aria-expanded={menu} onClick={() => setMenu((open) => !open)}>{t('fieldMenu')}</button>
            {menu && (
              <div className="absolute z-10 mt-2 grid w-64 gap-1 rounded-2xl border border-garis bg-kertas p-2 shadow-sm">
                {FIELD_TYPES.map((type) => (
                  <button key={type} type="button" className="min-h-11 rounded-xl px-3 text-left hover:bg-latar" onClick={() => addField(type)}>{tType(type)}</button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t('criteria')}</h2>
          <p className="text-[15px] leading-6 text-teks-redup">{t('criteriaHelp')}</p>
          <fieldset className="space-y-2">
            <legend className="font-semibold">{t('criteria')}</legend>
            <div className="flex flex-wrap gap-2">
              {NICHES.map((niche) => (
                <label key={niche} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-garis px-3 has-[:checked]:border-nila-800 has-[:checked]:bg-nila-800 has-[:checked]:text-gading">
                  <input type="checkbox" className="size-4 accent-nila-800" checked={criteria.niches.includes(niche)} onChange={() => setCriteria({ ...criteria, niches: toggle(criteria.niches, niche) })} />
                  {tNiche(niche)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((platform) => (
              <label key={platform} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-garis px-3 has-[:checked]:border-nila-800 has-[:checked]:bg-nila-800 has-[:checked]:text-gading">
                <input type="checkbox" className="size-4 accent-nila-800" checked={criteria.platforms.includes(platform)} onChange={() => setCriteria({ ...criteria, platforms: toggle(criteria.platforms, platform) })} />
                {tPlatform(platform)}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {TIERS.map((tier) => (
              <label key={tier} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-garis px-3 text-[14px] has-[:checked]:border-nila-800 has-[:checked]:bg-nila-800 has-[:checked]:text-gading">
                <input type="checkbox" className="size-4 accent-nila-800" checked={criteria.tiers.includes(tier)} onChange={() => setCriteria({ ...criteria, tiers: toggle(criteria.tiers, tier) })} />
                {tTier(tier, { range: tierRange(tier, locale) })}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {GENDERS.map((gender) => (
              <label key={gender} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-garis px-3 has-[:checked]:border-nila-800 has-[:checked]:bg-nila-800 has-[:checked]:text-gading">
                <input type="checkbox" className="size-4 accent-nila-800" checked={criteria.genders.includes(gender)} onChange={() => setCriteria({ ...criteria, genders: toggle(criteria.genders, gender) })} />
                {tGender(gender)}
              </label>
            ))}
          </div>
          <Field label={t('countryFilter')} hint={t('criteriaHelp')}>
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
              <label className="flex min-h-11 items-center gap-3 font-semibold">
                <input type="checkbox" className="size-5 accent-nila-800" {...form.register('confirmAll')} />
                {t('confirmAll')}
              </label>
            </div>
          )}
        </section>

        <div className="flex flex-wrap gap-3">
          <button type="submit" name="intent" value="save" disabled={pending} className="inline-flex min-h-11 items-center rounded-2xl border border-nila-800 bg-kertas px-5 font-bold text-nila-800">{t('save')}</button>
          <button type="submit" name="intent" value="publish" disabled={pending} data-testid="publish-job" className="inline-flex min-h-11 items-center rounded-2xl bg-nila-800 px-5 font-bold text-gading">{t('publish')}</button>
        </div>
      </form>
      <aside className="mt-10 lg:sticky lg:top-4 lg:mt-0">
        <p className="mb-3 text-[13px] font-semibold text-teks-redup">{t('preview')}</p>
        <div className="rounded-2xl border border-garis bg-latar p-4">
          <ApplyForm preview slug="preview" fields={fields} locale={locale} />
        </div>
      </aside>
    </div>
  );
}
