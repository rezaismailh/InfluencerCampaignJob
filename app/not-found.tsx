import { getTranslations } from 'next-intl/server';
import { PublicFrame } from '@/components/public-frame';
import { buttonClass } from '@/components/ui/button';
import Link from 'next/link';

export default async function NotFound() {
  const t = await getTranslations('job');
  return (
    <PublicFrame>
      <h1 className="text-2xl font-bold">{t('notFound')}</h1>
      <Link href="/" className={buttonClass('primary', 'md', 'mt-4')}>{t('back')}</Link>
    </PublicFrame>
  );
}
