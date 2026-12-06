import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import { LOCALES } from '@/i18n/config';
import { cn } from '@/lib/cn';

export async function LanguageSwitch({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const locale = await getLocale();
  const path = (await headers()).get('x-pathname') || '/';
  const t = await getTranslations('locale');
  return (
    <div className="flex gap-2" role="group" aria-label={t('label')}>
      {LOCALES.map((code) => {
        const active = code === locale;
        const look = tone === 'dark'
          ? (active ? 'border-gading text-gading' : 'border-gading/40 text-gading')
          : (active ? 'border-nila-800 bg-nila-800 text-gading' : 'border-garis bg-kertas text-teks');
        return (
          <a
            key={code}
            href={`${path}?lang=${code}`}
            aria-current={active ? 'true' : undefined}
            className={cn('inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-medium', look)}
          >
            {t(code)}
          </a>
        );
      })}
    </div>
  );
}
