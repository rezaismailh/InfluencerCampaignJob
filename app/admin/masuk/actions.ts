'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isAllowlisted } from '@/lib/allowlist';
import { sessionCookieOptions } from '@/lib/admin';
import { adminCodeEmail } from '@/lib/email/compose';
import { EmailNotConfigured, sendEmail } from '@/lib/email/send';
import { ADMIN_CODE_TTL_MS, MAX_CODE_ATTEMPTS } from '@/lib/limits';
import { ADMIN_COOKIE, signSession } from '@/lib/session';
import { fixedAdminCode, siteUrl } from '@/lib/site';
import { getStore } from '@/lib/store';
import { hashToken, hashesEqual, randomCode } from '@/lib/tokens';
import { localeParam, withQuery } from '@/lib/url';

function go(params: Record<string, string>): never {
  redirect(withQuery('/admin/masuk', params));
}

export async function requestAdminCode(formData: FormData) {
  const lang = localeParam(formData);
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) go({ lang, error: 'invalid_email' });
  if (isAllowlisted(email)) {
    const code = fixedAdminCode() ?? randomCode();
    const expires = new Date(Date.now() + ADMIN_CODE_TTL_MS).toISOString();
    const saved = await getStore().saveAdminCode(email, hashToken(code), expires);
    if (saved === 'saved') {
      try {
        await sendEmail(adminCodeEmail(email, code, lang, `${await siteUrl()}/admin/masuk`));
      } catch (error) {
        if (error instanceof EmailNotConfigured) go({ lang, email, sent: '1', error: 'email_not_configured' });
        go({ lang, email, sent: '1', error: 'generic' });
      }
    }
  }
  go({ lang, email, sent: '1' });
}

export async function verifyAdminCode(formData: FormData) {
  const lang = localeParam(formData);
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const code = String(formData.get('code') ?? '').replace(/\s/g, '');
  const next = String(formData.get('next') ?? '/admin');
  const safeNext = next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
  function back(error: string): never {
    go({ lang, email, sent: '1', error });
  }
  if (!isAllowlisted(email)) back('invalid_code');
  const row = await getStore().adminCode(email);
  if (!row) back('invalid_code');
  if (row.attempts >= MAX_CODE_ATTEMPTS) back('too_many_attempts');
  if (new Date(row.expiresAt).getTime() < Date.now()) back('code_expired');
  if (!hashesEqual(row.codeHash, hashToken(code))) {
    await getStore().bumpAdminAttempt(email);
    back('invalid_code');
  }
  const token = signSession(email);
  if (!token) back('session_secret');
  await getStore().clearAdminCode(email);
  (await cookies()).set(ADMIN_COOKIE, token, sessionCookieOptions());
  redirect(withQuery(safeNext, { lang }));
}

export async function logoutAction() {
  (await cookies()).set(ADMIN_COOKIE, '', { ...sessionCookieOptions(), maxAge: 0 });
  redirect('/admin/masuk');
}
