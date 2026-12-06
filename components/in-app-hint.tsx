import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { HINT_SCRIPT, detectInApp } from '@/lib/in-app-browser';

/** Non-blocking hint. The page under it stays usable when the link cannot leave the webview. */
export async function InAppHint() {
  const ua = (await headers()).get('user-agent');
  const inApp = detectInApp(ua);
  if (!inApp) return null;
  const t = await getTranslations('inApp');
  const app = t(`app.${inApp.app}`);
  return (
    <div data-testid="inapp-hint" className="border-b border-garis bg-kertas px-4 py-3 text-[13px] leading-[18px] text-teks">
      <p>{t('hint', { app })}</p>
      <p className="mt-1 text-teks-redup">{t('manual')}</p>
      <a id="tali-open-browser" data-os={inApp.os} href="#tali-open-browser" className="mt-2 inline-flex min-h-11 items-center font-bold text-nila-800 underline underline-offset-4">
        {t('open')}
      </a>
      <script dangerouslySetInnerHTML={{ __html: HINT_SCRIPT }} />
    </div>
  );
}
