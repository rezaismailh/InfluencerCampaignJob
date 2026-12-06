import { hashToken } from '@/lib/tokens';
import { getStore } from '@/lib/store';
import type { BotKeyPublic, BotScope } from '@/lib/store/types';
import { allowBotRequest } from './rate-limit';
import { bearerToken } from './keys';

export type BotAuth =
  | { ok: true; key: BotKeyPublic }
  | { ok: false; status: 401 | 403 | 429; error: 'unauthorized' | 'forbidden' | 'rate_limited'; key?: BotKeyPublic };

export async function authenticateBot(request: Request, scope: BotScope): Promise<BotAuth> {
  const token = bearerToken(request.headers.get('authorization'));
  if (!token) return { ok: false, status: 401, error: 'unauthorized' };
  const key = await getStore().findBotKeyByHash(hashToken(token));
  if (!key || key.revokedAt) return { ok: false, status: 401, error: 'unauthorized' };
  await getStore().touchBotKey(key.id);
  if (!allowBotRequest(key.id)) return { ok: false, status: 429, error: 'rate_limited', key };
  if (!key.scopes.includes(scope)) return { ok: false, status: 403, error: 'forbidden', key };
  return { ok: true, key };
}
