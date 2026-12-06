import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from '@/i18n/config';
import { isAllowlisted } from '@/lib/allowlist';
import { publicOrigin } from '@/lib/public-origin';
import { ADMIN_COOKIE, readSession } from '@/lib/session';

function fromAccept(header: string | null): Locale | null {
  const first = header?.split(',')[0]?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (first.startsWith('en')) return 'en';
  if (first.startsWith('id') || first.startsWith('in')) return 'id';
  return null;
}

export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  const query = request.nextUrl.searchParams.get('lang');
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(query) ? query : isLocale(cookie) ? cookie : fromAccept(request.headers.get('accept-language')) ?? DEFAULT_LOCALE;
  requestHeaders.set('x-tali-locale', locale);
  requestHeaders.set('x-pathname', request.nextUrl.pathname);

  const path = request.nextUrl.pathname;
  if (path.startsWith('/admin') && path !== '/admin/masuk') {
    const session = readSession(request.cookies.get(ADMIN_COOKIE)?.value);
    if (!session || !isAllowlisted(session.email)) {
      const url = new URL('/admin/masuk', publicOrigin(request));
      url.searchParams.set('next', path);
      if (isLocale(query)) url.searchParams.set('lang', query);
      return NextResponse.redirect(url);
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (isLocale(query)) {
    response.cookies.set(LOCALE_COOKIE, query, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|sw.js|base.css|manifest.webmanifest|icons/|brand/|.*\\.(?:png|svg|jpg|jpeg|webp|ico)$).*)'],
};
