import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitch } from './language-switch';
import { Wordmark } from './wordmark';

export async function PublicFrame({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <div className="mx-auto min-h-screen w-full max-w-lg">
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label={t('meta.title')}><Wordmark height={28} /></Link>
        <LanguageSwitch />
      </header>
      <div className="px-4 pb-8">{children}</div>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-garis px-4 py-6 text-[13px] text-teks-redup">
        <span>{t('footer.tagline')}</span>
        <Link href="/langganan" className="font-bold text-nila-800">{t('nav.subscribe')}</Link>
        <Link href="/privasi" className="font-bold text-nila-800">{t('footer.privacy')}</Link>
        <Link href="/ketentuan" className="font-bold text-nila-800">{t('footer.terms')}</Link>
      </footer>
    </div>
  );
}
