import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { SubscribeForm } from '@/components/forms/subscribe-form';
import { PublicFrame } from '@/components/public-frame';
import { Alert } from '@/components/ui/alert';
import { countryOptions } from '@/lib/countries';

export const dynamic = 'force-dynamic';

export default async function SubscribePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const status = typeof sp.status === 'string' ? sp.status : undefined;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const t = await getTranslations('subscribe');
  const tErr = await getTranslations('errors');
  const locale = await getLocale();
  return (
    <PublicFrame>
      <h1 className="text-[32px] font-extrabold leading-10">{t('title')}</h1>
      <p className="mt-3 mb-8 text-base leading-6 text-teks-redup">{t('body')}</p>
      {status === 'sent' && <Alert tone="success"><p className="font-bold" data-testid="subscribe-sent">{t('sentTitle')}</p><p className="mt-1">{t('sentBody')}</p></Alert>}
      {status === 'already' && (
        <Alert tone="info">
          <p className="font-bold">{t('alreadyTitle')}</p>
          <p className="mt-1">{t('alreadyBody')}</p>
          <Link href="/langganan/ubah" className="mt-2 inline-flex min-h-11 items-center font-bold text-nila-800">{t('editLink')}</Link>
        </Alert>
      )}
      {error && <div className="mb-4"><Alert tone="danger">{tErr.has(error as 'generic') ? tErr(error as 'generic') : tErr('generic')}</Alert></div>}
      {status !== 'sent' && status !== 'already' && (
        <SubscribeForm locale={locale} countries={countryOptions(locale)} error={undefined} />
      )}
      <p className="mt-4">
        <Link href="/langganan/ubah" className="font-bold text-nila-800">{t('editLink')}</Link>
      </p>
    </PublicFrame>
  );
}
