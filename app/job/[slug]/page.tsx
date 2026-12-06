import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ApplyForm } from '@/components/forms/apply-form';
import { PublicFrame } from '@/components/public-frame';
import { Alert } from '@/components/ui/alert';
import { pickLocale } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function JobPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const field = typeof sp.field === 'string' ? sp.field : undefined;
  const status = typeof sp.status === 'string' ? sp.status : undefined;
  const t = await getTranslations('job');
  const home = await getTranslations('home');
  const locale = await getLocale();
  const job = await getStore().getPublicJob(slug);

  return (
    <PublicFrame>
      <Link href="/" className="mb-3 inline-flex min-h-11 items-center font-bold text-nila-800">{t('back')}</Link>
      {!job ? (
        <Alert tone="warning">{t('notFound')}</Alert>
      ) : (
        <article className="space-y-4">
          <header>
            <p className="text-[13px] font-bold text-teks-redup">{t('brandBy', { brand: job.brand })}</p>
            <h1 className="text-2xl font-bold leading-8">{pickLocale(job.title, locale)}</h1>
            {pickLocale(job.compensation, locale) && (
              <p className="mt-2 text-[15px]">{home('compensation')}: {pickLocale(job.compensation, locale)}</p>
            )}
            {job.deadline && <p className="text-[13px] text-teks-redup">{home('deadline', { date: formatDay(job.deadline, locale) })}</p>}
          </header>
          {pickLocale(job.description, locale) && <p className="whitespace-pre-wrap text-[15px] leading-6">{pickLocale(job.description, locale)}</p>}
          {!job.accepting && <Alert tone="warning">{t('closed')}</Alert>}
          {status === 'sent' && (
            <Alert tone="success">
              <p className="font-bold" data-testid="apply-success">{t('successTitle')}</p>
              <p className="mt-1">{t('successBody')}</p>
            </Alert>
          )}
          {job.accepting && status !== 'sent' && (
            <ApplyForm slug={job.slug} fields={job.form} locale={locale} error={error} fieldId={field} />
          )}
        </article>
      )}
    </PublicFrame>
  );
}
