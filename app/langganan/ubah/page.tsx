import { getLocale, getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select } from '@/components/ui/field';
import { countryOptions } from '@/lib/countries';
import { NICHES } from '@/lib/niches';
import { getStore } from '@/lib/store';
import { GENDERS, PLATFORMS } from '@/lib/types';
import { TIERS, tierRange } from '@/lib/tiers';

export const dynamic = 'force-dynamic';

export default async function EditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const token = typeof sp.token === 'string' ? sp.token : '';
  const email = typeof sp.email === 'string' ? sp.email : '';
  const sent = sp.sent === '1';
  const status = typeof sp.status === 'string' ? sp.status : undefined;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const t = await getTranslations('edit');
  const sub = await getTranslations('subscribe');
  const tErr = await getTranslations('errors');
  const tNiche = await getTranslations('niche');
  const tPlatform = await getTranslations('platform');
  const tTier = await getTranslations('tier');
  const tGender = await getTranslations('gender');
  const locale = await getLocale();
  const subscriber = token ? await getStore().subscriberByEditToken(token) : null;
  const username = (platform: string) => subscriber?.platforms.find((item) => item.platform === platform)?.username ?? '';

  return (
    <PublicFrame>
      <h1 className="text-[32px] font-extrabold leading-10">{t('title')}</h1>
      <p className="mt-3 mb-8 text-base leading-6 text-teks-redup">{t('body')}</p>
      {error && <div className="mb-4"><Alert tone="danger">{tErr.has(error as 'generic') ? tErr(error as 'generic') : tErr('generic')}</Alert></div>}
      {status === 'saved' && <Alert tone="success"><p className="font-bold" data-testid="edit-saved">{t('savedTitle')}</p><p className="mt-1">{t('savedBody')}</p></Alert>}
      {!subscriber && !sent && status !== 'saved' && (
        <form action="/api/edit-code" method="post" className="space-y-4">
          <input type="hidden" name="locale" value={locale} />
          <Field htmlFor="email" label={t('email')}><Input id="email" name="email" type="email" required defaultValue={email} /></Field>
          <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('sendCode')}</button>
        </form>
      )}
      {!subscriber && sent && status !== 'saved' && (
        <form action="/api/edit-verify" method="post" className="space-y-4" data-testid="edit-code-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="email" value={email} />
          <Alert tone="info">{t('codeSent')}</Alert>
          <Field htmlFor="code" label={t('code')}><Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" /></Field>
          <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('check')}</button>
        </form>
      )}
      {subscriber && status !== 'saved' && (
        <form action="/api/edit-save" method="post" className="space-y-4" data-testid="edit-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="email" value={subscriber.email} />
          <Field htmlFor="email" label={sub('email')}><Input id="email" value={subscriber.email} readOnly /></Field>
          <Field htmlFor="country" label={sub('country')}>
            <Select id="country" name="country" defaultValue={subscriber.country}>
              {countryOptions(locale).map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
            </Select>
          </Field>
          <Field htmlFor="region" label={sub('region')} hint={sub('regionHint')}><Input id="region" name="region" defaultValue={subscriber.region} maxLength={80} /></Field>
          <fieldset className="space-y-1">
            <legend className="font-bold">{sub('niches')}</legend>
            {NICHES.map((niche) => (
              <label key={niche} className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="niches" value={niche} defaultChecked={subscriber.niches.includes(niche)} className="size-5 accent-nila-800" />
                {tNiche(niche)}
              </label>
            ))}
          </fieldset>
          {PLATFORMS.map((platform) => (
            <Field key={platform} htmlFor={`username_${platform}`} label={sub('username', { platform: tPlatform(platform) })}>
              <Input id={`username_${platform}`} name={`username_${platform}`} defaultValue={username(platform)} autoCapitalize="none" />
            </Field>
          ))}
          <Field htmlFor="tier" label={sub('tier')}>
            <Select id="tier" name="tier" defaultValue={subscriber.tier}>
              {TIERS.map((tier) => <option key={tier} value={tier}>{tTier(tier, { range: tierRange(tier, locale) })}</option>)}
            </Select>
          </Field>
          <Field htmlFor="gender" label={sub('gender')}>
            <Select id="gender" name="gender" defaultValue={subscriber.gender}>
              {GENDERS.map((gender) => <option key={gender} value={gender}>{tGender(gender)}</option>)}
            </Select>
          </Field>
          <label className="flex items-start gap-3 text-[15px] leading-6">
            <input type="checkbox" name="consent" value="yes" defaultChecked required className="mt-1 size-5 accent-nila-800" />
            <span>{sub('consent')}</span>
          </label>
          <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('save')}</button>
        </form>
      )}
    </PublicFrame>
  );
}
