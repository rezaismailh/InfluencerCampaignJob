import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from './config';

// Language comes from ?lang=, then the NEXT_LOCALE cookie, then Accept-Language.
// The cookie is an enhancement: ?lang= still works when cookies are blocked.
export default getRequestConfig(async () => {
  const headerLocale = (await headers()).get('x-tali-locale');
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(headerLocale) ? headerLocale : isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  return {
    locale,
    timeZone: 'Asia/Jakarta',
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
