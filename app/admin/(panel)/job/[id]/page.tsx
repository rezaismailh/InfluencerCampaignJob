import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { closeAction, notifyAction, retrySheetAction } from '../../../actions';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { displayAnswer } from '@/lib/form';
import { pickLocale } from '@/lib/copy';
import { formatWhen } from '@/lib/dates';
import { getStore } from '@/lib/store';
import { matchesCriteria } from '@/lib/match';

export const dynamic = 'force-dynamic';

export default async function JobDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const store = getStore();
  const job = await store.getJob(id);
  if (!job) notFound();
  const responses = await store.listResponses(id);
  const matchable = job.status === 'published' ? (await store.listMatchable()).filter((person) => matchesCriteria(person, job.criteria)).length : 0;
  const t = await getTranslations('admin');
  const tErr = await getTranslations('errors');
  const locale = await getLocale();
  const status = typeof sp.status === 'string' ? sp.status : undefined;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const queued = typeof sp.queued === 'string' ? sp.queued : '0';
  const sent = typeof sp.sent === 'string' ? sp.sent : '0';
  const sheetTone = { pending: 'warning', written: 'success', failed: 'danger' } as const;

  return (
    <div className="space-y-4">
      <Link href="/admin" className="inline-flex min-h-11 items-center font-bold text-nila-800">{t('back')}</Link>
      <header>
        <p className="text-[13px] font-bold text-teks-redup">{job.brand}</p>
        <h1 className="text-2xl font-bold">{pickLocale(job.title, locale)}</h1>
        <p className="mt-1"><Badge tone={job.status === 'published' ? 'success' : job.status === 'closed' ? 'warning' : 'neutral'}>{t(job.status)}</Badge></p>
      </header>
      {status === 'saved' && <Alert tone="success">{t('saved')}</Alert>}
      {status === 'published' && <Alert tone="success">{t('opened')}</Alert>}
      {status === 'closed' && <Alert tone="success">{t('shut')}</Alert>}
      {status === 'sheet' && <Alert tone="success">{t('sheetReady')}</Alert>}
      {(status === 'notified' || status === 'published') && <Alert tone="info">{t('notified', { queued, sent })}</Alert>}
      {status === 'nomatch' && <Alert tone="warning">{t('noMatches')}</Alert>}
      {error && <Alert tone="warning">{tErr.has(error as 'generic') ? tErr(error as 'generic') : tErr('generic')}</Alert>}

      <p className="text-[15px]">{t('publicLink')}: <span className="break-all font-bold">/job/{job.slug}</span></p>
      <div className="flex flex-wrap gap-3">
        <Link href={`/admin/job/${job.id}/ubah`} className="inline-flex min-h-11 items-center rounded-[14px] border border-nila-800 px-4 font-bold text-nila-800">{t('edit')}</Link>
        {job.status === 'published' && (
          <form action={notifyAction}>
            <input type="hidden" name="id" value={job.id} />
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="inline-flex min-h-11 items-center rounded-[14px] bg-nila-800 px-4 font-bold text-gading">{t('notify')} ({matchable})</button>
          </form>
        )}
        {job.status !== 'closed' && (
          <form action={closeAction}>
            <input type="hidden" name="id" value={job.id} />
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="inline-flex min-h-11 items-center font-bold text-bahaya">{t('close')}</button>
          </form>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">{t('sheet')}</h2>
        {job.sheetUrl ? <a href={job.sheetUrl} className="break-all font-bold text-nila-800">{job.sheetUrl}</a> : <p className="text-teks-redup">{t('noSheet')}</p>}
        <form action={retrySheetAction}>
          <input type="hidden" name="id" value={job.id} />
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="inline-flex min-h-11 items-center font-bold text-nila-800">{job.sheetUrl ? t('retry') : t('createSheet')}</button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t('responses')}</h2>
        {responses.length === 0 ? <p className="text-teks-redup">{t('noResponses')}</p> : responses.map((row) => (
          <article key={row.id} className="space-y-2 rounded-2xl border border-garis bg-kertas p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-teks-redup">{t('submitted', { when: formatWhen(row.createdAt, locale) })}</p>
              <Badge tone={sheetTone[row.sheetStatus]}>{row.sheetStatus === 'written' ? t('sheetWritten') : row.sheetStatus === 'failed' ? t('sheetFailed') : t('sheetPending')}</Badge>
            </div>
            {job.form.map((field) => (
              <p key={field.id} className="text-[15px]">
                <span className="font-bold">{pickLocale(field.label, locale)}: </span>
                {field.type === 'file'
                  ? row.fileLinks.filter((link) => link.fieldId === field.id).map((link) => link.url).join(' ')
                  : displayAnswer(row.answers[field.id], field, locale)}
              </p>
            ))}
          </article>
        ))}
      </section>
    </div>
  );
}
