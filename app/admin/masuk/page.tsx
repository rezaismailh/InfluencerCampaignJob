import { getLocale, getTranslations } from 'next-intl/server';
import { requestAdminCode, verifyAdminCode } from './actions';
import { LanguageSwitch } from '@/components/language-switch';
import { Alert } from '@/components/ui/alert';
import { Field, Input } from '@/components/ui/field';
import { Wordmark } from '@/components/wordmark';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const sent = sp.sent === '1';
  const email = typeof sp.email === 'string' ? sp.email : '';
  const error = typeof sp.error === 'string' ? sp.error : undefined;
  const next = typeof sp.next === 'string' && sp.next.startsWith('/admin') ? sp.next : '/admin';
  const t = await getTranslations('admin');
  const tErr = await getTranslations('errors');
  const locale = await getLocale();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Wordmark height={36} />
        <LanguageSwitch />
      </div>
      <h1 className="text-2xl font-bold">{t('loginTitle')}</h1>
      <p className="mt-2 mb-4 text-[15px] text-teks-redup">{t('loginBody')}</p>
      {error && <div className="mb-4"><Alert tone="danger">{tErr.has(error as 'generic') ? tErr(error as 'generic') : tErr('generic')}</Alert></div>}
      {!sent ? (
        <form action={requestAdminCode} className="space-y-4" data-testid="admin-email-form">
          <input type="hidden" name="locale" value={locale} />
          <Field htmlFor="email" label={t('email')}><Input id="email" name="email" type="email" required autoComplete="username" /></Field>
          <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('sendCode')}</button>
        </form>
      ) : (
        <form action={verifyAdminCode} className="space-y-4" data-testid="admin-code-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <Alert tone="info">{t('codeSent')}</Alert>
          <Field htmlFor="code" label={t('code')}><Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" /></Field>
          <button type="submit" data-testid="admin-enter" className="inline-flex min-h-11 w-full items-center justify-center rounded-[14px] bg-nila-800 px-5 font-bold text-gading">{t('enter')}</button>
        </form>
      )}
    </main>
  );
}
