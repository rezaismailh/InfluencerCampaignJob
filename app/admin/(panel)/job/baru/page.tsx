import { getLocale, getTranslations } from 'next-intl/server';
import { saveJobAction } from '../../../actions';
import { JobEditor } from '@/components/admin/job-editor';
import { countryOptions } from '@/lib/countries';

export const dynamic = 'force-dynamic';

export default async function NewJobPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const t = await getTranslations('admin');
  const locale = await getLocale();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t('newJob')}</h1>
      <JobEditor job={null} countries={countryOptions(locale)} locale={locale} error={error} action={saveJobAction} />
    </div>
  );
}
