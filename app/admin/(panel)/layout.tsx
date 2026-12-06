import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { logoutAction } from '../masuk/actions';
import { LanguageSwitch } from '@/components/language-switch';
import { Wordmark } from '@/components/wordmark';
import { requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const t = await getTranslations('admin');
  return (
    <div className="mx-auto min-h-screen w-full max-w-6xl">
      <header className="bg-nila-800 px-4 py-3 text-gading">
        <div className="flex items-center justify-between gap-3">
          <Link href="/admin" aria-label="Tali"><Wordmark on="dark" height={28} /></Link>
          <LanguageSwitch tone="dark" />
        </div>
        <nav className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] font-bold">
          <Link href="/admin" className="inline-flex min-h-11 items-center">{t('jobs')}</Link>
          <Link href="/admin/job/baru" className="inline-flex min-h-11 items-center">{t('newJob')}</Link>
          <Link href="/admin/pelanggan" className="inline-flex min-h-11 items-center">{t('subscribers')}</Link>
          <Link href="/admin/bot" className="inline-flex min-h-11 items-center">{t('bots')}</Link>
          <Link href="/admin/jejak" className="inline-flex min-h-11 items-center">{t('audit')}</Link>
          <form action={logoutAction}>
            <button type="submit" className="inline-flex min-h-11 items-center text-gading">{t('logout')}</button>
          </form>
        </nav>
        <p className="pb-1 text-[13px] text-gading/80">{admin.email}</p>
      </header>
      <div className="px-4 py-5">{children}</div>
    </div>
  );
}
