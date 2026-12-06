import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { InAppHint } from '@/components/in-app-hint';
import { ServiceWorker } from '@/components/service-worker';
import { ERROR_SCRIPT } from '@/lib/client-errors';
import { env } from '@/lib/env';
import './base.css';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta');
  return {
    title: { default: 'Tali', template: '%s · Tali' },
    description: t('description'),
    applicationName: 'Tali',
    icons: { icon: '/icons/favicon.svg', apple: '/icons/apple-touch-icon.png' },
  };
}

export const viewport: Viewport = {
  themeColor: '#24206B',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale}>
      <body className="min-h-screen antialiased">
        <script dangerouslySetInnerHTML={{ __html: ERROR_SCRIPT }} />
        <NextIntlClientProvider messages={messages}>
          <InAppHint />
          {children}
        </NextIntlClientProvider>
        <ServiceWorker enable={env('ENABLE_PWA') === '1'} />
      </body>
    </html>
  );
}
