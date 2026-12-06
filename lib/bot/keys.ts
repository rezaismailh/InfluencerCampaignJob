import { hashToken, randomToken } from '@/lib/tokens';
import { BOT_SCOPES, type BotScope } from '@/lib/store/types';

export function generateBotSecret(): { secret: string; keyHash: string; prefix: string } {
  const secret = `tali_${randomToken(32)}`;
  return { secret, keyHash: hashToken(secret), prefix: secret.slice(0, 12) };
}

export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

export function normalizeScopes(input: unknown): BotScope[] {
  const wanted = new Set<BotScope>(['read']);
  const values = Array.isArray(input) ? input : [];
  for (const value of values) {
    if (typeof value === 'string' && (BOT_SCOPES as readonly string[]).includes(value)) wanted.add(value as BotScope);
  }
  return BOT_SCOPES.filter((scope) => wanted.has(scope));
}
