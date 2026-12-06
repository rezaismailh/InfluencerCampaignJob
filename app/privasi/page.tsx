import { getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';

export default async function PrivacyPage() {
  const t = await getTranslations('legal');
  const keys = ['privacy1', 'privacy2', 'privacy3', 'privacy4', 'privacy5', 'privacy6'] as const;
  return (
    <PublicFrame>
      <h1 className="text-2xl font-bold">{t('privacyTitle')}</h1>
      <p className="mt-2 text-[13px] text-teks-redup">{t('updated')}</p>
      <div className="mt-4 space-y-4 text-[15px] leading-6">
        {keys.map((key) => <p key={key}>{t(key)}</p>)}
      </div>
    </PublicFrame>
  );
}
