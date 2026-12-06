import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';
import { EmptyState } from '@/components/ui/page';
import { pickLocale } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const t = await getTranslations('home');
  const locale = await getLocale();
  const jobs = await getStore().listPublicJobs();
  return (
    <PublicFrame>
      <h1 className="text-[32px] font-extrabold leading-10 tracking-tight">{t('title')}</h1>
      <p className="mt-3 text-base leading-6 text-teks-redup">{t('body')}</p>
      <Link href="/langganan" className="mt-5 inline-flex min-h-11 items-center text-[15px] font-bold text-nila-800 underline decoration-garis underline-offset-4">{t('subscribe')}</Link>
      <h2 className="mb-3 mt-10 text-xl font-bold">{t('openJobs')}</h2>
      {jobs.length === 0 ? (
        <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
      ) : (
        <ul data-testid="job-list" className="divide-y divide-garis border-y border-garis">
          {jobs.map((job) => {
            const compensation = pickLocale(job.compensation, locale);
            return (
              <li key={job.id}>
                <Link href={`/job/${job.slug}`} className="block py-4">
                  <p className="text-[13px] text-teks-redup">{job.brand}</p>
                  <p className="mt-1 text-lg font-bold leading-7">{pickLocale(job.title, locale)}</p>
                  <p className="mt-1 text-[15px] text-teks-redup">
                    {[compensation, job.deadline ? t('deadline', { date: formatDay(job.deadline, locale) }) : ''].filter(Boolean).join(' · ')}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PublicFrame>
  );
}
