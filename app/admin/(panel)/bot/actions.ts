'use server';

import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import { generateBotSecret, normalizeScopes } from '@/lib/bot/keys';
import { getStore } from '@/lib/store';
import { localeParam, withQuery } from '@/lib/url';

export type BotCreateState = { secret?: string; prefix?: string; error?: string };

export async function createBotAction(_prev: BotCreateState, formData: FormData): Promise<BotCreateState> {
  await requireAdmin();
  const name = String(formData.get('name') ?? '').trim().slice(0, 80);
  if (name.length < 2) return { error: 'bot_name' };
  const scopes = normalizeScopes(formData.getAll('scopes'));
  const generated = generateBotSecret();
  await getStore().createBotKey({ name, keyHash: generated.keyHash, prefix: generated.prefix, scopes });
  return { secret: generated.secret, prefix: generated.prefix };
}

export async function revokeBotAction(formData: FormData) {
  await requireAdmin();
  const lang = localeParam(formData);
  const id = String(formData.get('id') ?? '');
  await getStore().revokeBotKey(id);
  redirect(withQuery('/admin/bot', { lang, status: 'revoked' }));
}
