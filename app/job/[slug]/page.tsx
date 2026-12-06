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
      <Link href="/" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-nila-800">{t('back')}</Link>
      {!job ? (
        <Alert tone="warning">{t('notFound')}</Alert>
      ) : status === 'sent' ? (
        <div className="mt-6 space-y-3" data-testid="apply-success">
          <h1 className="text-[32px] font-extrabold leading-10">{t('successTitle')}</h1>
          <p className="text-base leading-6 text-teks-redup">{t('successBody')}</p>
          <Link href="/" className="inline-flex min-h-11 items-center font-bold text-nila-800">{t('back')}</Link>
        </div>
      ) : (
        <article className="mt-2 space-y-8">
          <header className="space-y-2">
            <p className="text-[13px] text-teks-redup">{job.brand}</p>
            <h1 className="text-[32px] font-extrabold leading-10">{pickLocale(job.title, locale)}</h1>
            <p className="text-[15px] text-teks-redup">
              {[
                pickLocale(job.compensation, locale),
                job.deadline ? home('deadline', { date: formatDay(job.deadline, locale) }) : '',
              ].filter(Boolean).join(' · ')}
            </p>
          </header>
          {pickLocale(job.description, locale) && <p className="whitespace-pre-wrap text-base leading-7">{pickLocale(job.description, locale)}</p>}
          {!job.accepting && <Alert tone="warning">{t('closed')}</Alert>}
          {job.accepting && (
            <ApplyForm slug={job.slug} fields={job.form} locale={locale} error={error} fieldId={field} />
          )}
        </article>
      )}
    </PublicFrame>
  );
}
