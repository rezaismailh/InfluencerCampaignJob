import { getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';

export default async function TermsPage() {
  const t = await getTranslations('legal');
  const keys = ['terms1', 'terms2', 'terms3', 'terms4', 'terms5'] as const;
  return (
    <PublicFrame>
      <h1 className="text-2xl font-bold">{t('termsTitle')}</h1>
      <p className="mt-2 text-[13px] text-teks-redup">{t('updated')}</p>
      <div className="mt-4 space-y-4 text-[15px] leading-6">
        {keys.map((key) => <p key={key}>{t(key)}</p>)}
      </div>
    </PublicFrame>
  );
}
