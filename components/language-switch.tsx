import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALES } from '@/i18n/config';
import { cn } from '@/lib/cn';

export async function LanguageSwitch() {
  const locale = await getLocale();
  const path = (await headers()).get('x-pathname') || '/';
  const t = await getTranslations('locale');
  return (
    <div className="flex gap-2" role="group" aria-label={t('label')}>
      {LOCALES.map((code) => (
        <a
          key={code}
          href={`${path}?lang=${code}`}
          aria-current={code === locale ? 'true' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center rounded-full border px-4 text-[15px] font-medium',
            code === locale ? 'border-nila-800 bg-nila-800 text-gading' : 'border-garis bg-kertas text-teks',
          )}
        >
          {t(code)}
        </a>
      ))}
    </div>
  );
}
