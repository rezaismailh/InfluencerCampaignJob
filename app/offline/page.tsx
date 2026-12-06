import { getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';

export default async function OfflinePage() {
  const t = await getTranslations('offline');
  return (
    <PublicFrame>
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <p className="mt-2 text-[15px] text-teks-redup">{t('body')}</p>
    </PublicFrame>
  );
}
