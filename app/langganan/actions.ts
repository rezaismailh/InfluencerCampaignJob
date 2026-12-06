import { confirmEmail, editCodeEmail } from '@/lib/email/compose';
import { EmailNotConfigured, sendEmail } from '@/lib/email/send';
import { parseSubscriberForm } from '@/lib/form';
import { unsubscribeTarget } from '@/lib/jobs/pipeline';
import { signUnsubscribe } from '@/lib/session';
import { siteUrl } from '@/lib/site';
import { getStore } from '@/lib/store';
import { randomCode } from '@/lib/tokens';
import { localeParam, withQuery } from '@/lib/url';

function go(path: string, lang: 'id' | 'en', params: Record<string, string>): string {
  return withQuery(path, { ...params, lang });
}

export async function handleSubscribe(formData: FormData): Promise<string> {
  const lang = localeParam(formData);
  const parsed = parseSubscriberForm(formData);
  if (!parsed.ok) return go('/langganan', lang, { error: parsed.error });
  if (parsed.honeypot) return go('/langganan', lang, { status: 'sent' });

  const store = getStore();
  const result = await store.subscribe(parsed.value);
  if (result.kind === 'already') return go('/langganan', lang, { status: 'already' });

  const site = await siteUrl();
  const unsub = signUnsubscribe(result.subscriber.id);
  if (!unsub) return go('/langganan', lang, { error: 'session_secret' });
  try {
    await sendEmail(confirmEmail(
      result.subscriber,
      `${site}/langganan/konfirmasi?token=${encodeURIComponent(result.confirmToken)}`,
      `${site}/langganan/berhenti?token=${encodeURIComponent(unsub)}`,
    ));
  } catch (error) {
    if (error instanceof EmailNotConfigured) return go('/langganan', lang, { error: 'email_not_configured' });
    console.error('confirm email', error);
    return go('/langganan', lang, { error: 'generic' });
  }
  return go('/langganan', lang, { status: 'sent' });
}

export async function handleConfirm(formData: FormData): Promise<string> {
  const lang = localeParam(formData);
  const token = String(formData.get('token') ?? '');
  const result = await getStore().confirmSubscriber(token);
  if (result !== 'ok') return go('/langganan/konfirmasi', lang, { error: result === 'expired' ? 'token_expired' : 'invalid_token' });
  return go('/langganan/konfirmasi', lang, { status: 'ok' });
}

export async function handleEditCode(formData: FormData): Promise<string> {
  const lang = localeParam(formData);
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const back = (params: Record<string, string>) => go('/langganan/ubah', lang, { ...params, email });
  if (!email.includes('@')) return back({ error: 'invalid_email' });
  const code = randomCode();
  const issued = await getStore().issueEditCode(email, code);
  if (issued?.sent) {
    const site = await siteUrl();
    const unsub = signUnsubscribe(issued.subscriber.id);
    if (!unsub) return back({ error: 'session_secret', sent: '1' });
    try {
      await sendEmail(editCodeEmail(issued.subscriber, code, `${site}/langganan/ubah`, `${site}/langganan/berhenti?token=${encodeURIComponent(unsub)}`));
    } catch (error) {
      if (error instanceof EmailNotConfigured) return back({ error: 'email_not_configured', sent: '1' });
      return back({ error: 'generic', sent: '1' });
    }
  }
  return back({ sent: '1' });
}

export async function handleEditVerify(formData: FormData): Promise<string> {
  const lang = localeParam(formData);
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const code = String(formData.get('code') ?? '').trim();
  const result = await getStore().verifyEditCode(email, code);
  if (!result.ok) return go('/langganan/ubah', lang, { sent: '1', email, error: result.error });
  return go('/langganan/ubah', lang, { token: result.token });
}

export async function handleEditSave(formData: FormData): Promise<string> {
  const lang = localeParam(formData);
  const token = String(formData.get('token') ?? '');
  const parsed = parseSubscriberForm(formData);
  if (!parsed.ok) return go('/langganan/ubah', lang, { token, error: parsed.error });
  if (parsed.honeypot) return go('/langganan/ubah', lang, { status: 'saved' });
  const updated = await getStore().updateSubscriber(token, parsed.value);
  if (!updated) return go('/langganan/ubah', lang, { error: 'token_expired' });
  return go('/langganan/ubah', lang, { status: 'saved' });
}

export async function handleUnsubscribe(formData: FormData): Promise<string> {
  const lang = localeParam(formData);
  const id = unsubscribeTarget(String(formData.get('token') ?? ''));
  if (!id) return go('/langganan/berhenti', lang, { error: 'invalid_token' });
  const ok = await getStore().unsubscribe(id);
  if (!ok) return go('/langganan/berhenti', lang, { error: 'invalid_token' });
  return go('/langganan/berhenti', lang, { status: 'ok' });
}
