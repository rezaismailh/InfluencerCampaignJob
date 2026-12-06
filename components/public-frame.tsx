import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitch } from './language-switch';
import { Wordmark } from './wordmark';

export async function PublicFrame({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <div className="mx-auto min-h-screen w-full max-w-xl">
      <header className="flex items-center justify-between gap-3 px-5 py-4">
        <Link href="/" aria-label={t('meta.title')} className="shrink-0"><Wordmark height={28} /></Link>
        <LanguageSwitch />
      </header>
      <div className="px-5 pb-12">{children}</div>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-8 text-[13px] text-teks-redup">
        <Link href="/langganan" className="underline decoration-garis underline-offset-4">{t('nav.subscribe')}</Link>
        <Link href="/privasi" className="underline decoration-garis underline-offset-4">{t('footer.privacy')}</Link>
        <Link href="/ketentuan" className="underline decoration-garis underline-offset-4">{t('footer.terms')}</Link>
      </footer>
    </div>
  );
}
