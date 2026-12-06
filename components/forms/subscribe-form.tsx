'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select } from '@/components/ui/field';
import { NICHES } from '@/lib/niches';
import { parseSubscriberForm } from '@/lib/form';
import { GENDERS, PLATFORMS } from '@/lib/types';
import { TIERS, tierRange } from '@/lib/tiers';

const clientSchema = z.object({
  email: z.string().trim().email(),
  country: z.string().min(2),
  tier: z.string().min(1),
  gender: z.string().min(1),
});

const chip = 'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-garis bg-kertas px-4 text-[15px] has-[:checked]:border-nila-800 has-[:checked]:bg-nila-800 has-[:checked]:text-gading';

export function SubscribeForm({
  locale,
  countries,
  error,
}: {
  locale: string;
  countries: { code: string; name: string }[];
  error?: string;
}) {
  const t = useTranslations('subscribe');
  const tErr = useTranslations('errors');
  const tNiche = useTranslations('niche');
  const tPlatform = useTranslations('platform');
  const tTier = useTranslations('tier');
  const tGender = useTranslations('gender');
  const form = useForm({ resolver: zodResolver(clientSchema) });
  const [clientError, setClientError] = useState<string | null>(null);
  const shown = clientError ?? error ?? null;

  return (
    <form
      action="/api/subscribe"
      method="post"
      data-testid="subscribe-form"
      className="space-y-8"
      onSubmit={(event) => {
        const parsed = parseSubscriberForm(new FormData(event.currentTarget));
        if (!parsed.ok) {
          event.preventDefault();
          setClientError(parsed.error);
        }
      }}
    >
      <input type="hidden" name="locale" value={locale === 'en' ? 'en' : 'id'} />
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label>{t('company')}<input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {shown && <Alert tone="danger">{tErr.has(shown as 'generic') ? tErr(shown as 'generic') : tErr('generic')}</Alert>}
      <Field htmlFor="email" label={t('email')} hint={t('emailHint')}>
        <Input id="email" type="email" autoComplete="email" required {...form.register('email')} />
      </Field>
      <div className="space-y-6">
        <Field htmlFor="country" label={t('country')}>
          <Select id="country" required autoComplete="country" {...form.register('country')} defaultValue="ID">
            {countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
          </Select>
        </Field>
        <Field htmlFor="region" label={t('region')} hint={t('regionHint')}>
          <Input id="region" name="region" autoComplete="address-level2" maxLength={80} />
        </Field>
      </div>
      <fieldset className="space-y-3">
        <legend className="text-[15px] font-semibold">{t('niches')}</legend>
        <div className="flex flex-wrap gap-2">
          {NICHES.map((niche) => (
            <label key={niche} className={chip}>
              <input type="checkbox" name="niches" value={niche} className="sr-only" />
              {tNiche(niche)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="text-[15px] font-semibold">{t('platforms')}</legend>
        <p className="text-[13px] leading-[18px] text-teks-redup">{t('platformHint')}</p>
        {PLATFORMS.map((platform) => (
          <Field key={platform} htmlFor={`username_${platform}`} label={t('username', { platform: tPlatform(platform) })}>
            <Input id={`username_${platform}`} name={`username_${platform}`} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="@nama" autoComplete="off" />
          </Field>
        ))}
      </fieldset>
      <Field htmlFor="tier" label={t('tier')} hint={t('tierHint')}>
        <Select id="tier" required {...form.register('tier')} defaultValue="nano">
          {TIERS.map((tier) => <option key={tier} value={tier}>{tTier(tier, { range: tierRange(tier, locale) })}</option>)}
        </Select>
      </Field>
      <Field htmlFor="gender" label={t('gender')}>
        <Select id="gender" required {...form.register('gender')} defaultValue="undisclosed">
          {GENDERS.map((gender) => <option key={gender} value={gender}>{tGender(gender)}</option>)}
        </Select>
      </Field>
      <label className="flex items-start gap-3 rounded-2xl border border-garis bg-kertas p-4 text-[15px] leading-6">
        <input type="checkbox" name="consent" value="yes" required className="mt-1 size-5 shrink-0 accent-nila-800" />
        <span>{t('consent')}</span>
      </label>
      <button type="submit" data-testid="subscribe-submit" className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-nila-800 px-5 text-[15px] font-bold text-gading">
        {t('submit')}
      </button>
    </form>
  );
}
