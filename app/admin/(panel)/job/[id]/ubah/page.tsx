import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { saveJobAction } from '../../../../actions';
import { JobEditor } from '@/components/admin/job-editor';
import { countryOptions } from '@/lib/countries';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function EditJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const job = await getStore().getJob(id);
  if (!job) notFound();
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const t = await getTranslations('admin');
  const locale = await getLocale();
  return (
    <div>
      <Link href={`/admin/job/${id}`} className="mb-3 inline-flex min-h-11 items-center font-bold text-nila-800">{t('back')}</Link>
      <h1 className="mb-4 text-2xl font-bold">{t('edit')}</h1>
      <JobEditor job={job} countries={countryOptions(locale)} locale={locale} error={error} action={saveJobAction} />
    </div>
  );
}
