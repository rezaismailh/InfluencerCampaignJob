import { getLocale, getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';
import { Alert } from '@/components/ui/alert';

export const dynamic = 'force-dynamic';

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const token = typeof sp.token === 'string' ? sp.token : '';
  const status = typeof sp.status === 'string' ? sp.status : undefined;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const t = await getTranslations('unsubscribe');
  const locale = await getLocale();
  return (
    <PublicFrame>
      {status === 'ok' ? (
        <Alert tone="success"><p className="font-bold" data-testid="unsubscribed">{t('okTitle')}</p><p className="mt-1">{t('okBody')}</p></Alert>
      ) : !token || error ? (
        <Alert tone="warning">{t('bad')}</Alert>
      ) : (
        <>
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          <p className="mt-2 mb-4 text-[15px] text-teks-redup">{t('body')}</p>
          <form action="/api/unsubscribe" method="post">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-bahaya px-5 font-bold text-kertas">{t('button')}</button>
          </form>
        </>
      )}
    </PublicFrame>
  );
}
