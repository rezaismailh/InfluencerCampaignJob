import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/page';
import { pickLocale } from '@/lib/copy';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

const tone = { draft: 'neutral', published: 'success', closed: 'warning' } as const;

export default async function AdminHome() {
  const t = await getTranslations('admin');
  const locale = await getLocale();
  const jobs = await getStore().listJobs();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t('jobs')}</h1>
      {jobs.length === 0 ? <EmptyState title={t('emptyJobs')} /> : (
        <ul className="space-y-3" data-testid="admin-jobs">
          {jobs.map((job) => (
            <li key={job.id} className="rounded-2xl border border-garis bg-kertas p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[13px] font-bold text-teks-redup">{job.brand}</p>
                  <p className="font-bold">{pickLocale(job.title, locale)}</p>
                </div>
                <Badge tone={tone[job.status]}>{t(job.status)}</Badge>
              </div>
              <Link href={`/admin/job/${job.id}`} className="mt-2 inline-flex min-h-11 items-center font-bold text-nila-800">{t('responses')}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
