import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAllowlisted } from './allowlist';
import { env } from './env';
import { ADMIN_COOKIE, readSession } from './session';

export async function requireAdmin(): Promise<{ email: string }> {
  const session = readSession((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!session || !isAllowlisted(session.email)) redirect('/admin/masuk');
  return session;
}

export function sessionCookieOptions() {
  const secure = (env('NEXT_PUBLIC_SITE_URL') ?? '').startsWith('https://');
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: 60 * 60 * 12 };
}
