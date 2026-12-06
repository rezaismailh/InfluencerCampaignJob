import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';
import { buttonClass } from '@/components/ui/button';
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
      <section className="mb-6 rounded-3xl bg-nila-800 px-5 py-6 text-gading">
        <p className="text-sm font-bold text-limau-400">{t('kicker')}</p>
        <h1 className="mt-2 text-[32px] font-extrabold leading-10 tracking-tight">{t('title')}</h1>
        <p className="mt-2 text-[15px] leading-6 text-gading/90">{t('body')}</p>
        <Link href="/langganan" className={buttonClass('accent', 'md', 'mt-4')}>{t('subscribe')}</Link>
      </section>
      <h2 className="mb-3 text-xl font-bold">{t('openJobs')}</h2>
      {jobs.length === 0 ? (
        <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
      ) : (
        <ul data-testid="job-list" className="space-y-3">
          {jobs.map((job) => {
            const compensation = pickLocale(job.compensation, locale);
            return (
              <li key={job.id}>
                <Link href={`/job/${job.slug}`} className="block rounded-2xl border border-garis bg-kertas p-4">
                  <p className="text-[13px] font-bold text-teks-redup">{job.brand}</p>
                  <p className="mt-1 text-lg font-bold leading-7">{pickLocale(job.title, locale)}</p>
                  {compensation && <p className="mt-2 text-[15px]">{t('compensation')}: {compensation}</p>}
                  {job.deadline && <p className="mt-1 text-[13px] text-teks-redup">{t('deadline', { date: formatDay(job.deadline, locale) })}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PublicFrame>
  );
}
