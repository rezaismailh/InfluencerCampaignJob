import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';

export const ADMIN_COOKIE = 'tali_admin';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

function secret(): string | null {
  const value = env('SESSION_SECRET');
  if (!value || value.length < 16) return null;
  return value;
}

export function signSession(email: string, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const body = Buffer.from(JSON.stringify({ email: email.trim().toLowerCase(), exp: now + MAX_AGE_MS })).toString('base64url');
  const sig = createHmac('sha256', key).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readSession(token: string | undefined | null, now = Date.now()): { email: string } | null {
  const key = secret();
  if (!key || !token) return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac('sha256', key).update(body).digest('base64url');
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { email?: string; exp?: number };
    if (!payload.email || typeof payload.exp !== 'number' || payload.exp < now) return null;
    return { email: payload.email };
  } catch {
    return null;
  }
}

/** Signed subscriber id for unsubscribe links. Survives until SESSION_SECRET rotates. */
export function signUnsubscribe(subscriberId: string): string | null {
  const key = secret();
  if (!key) return null;
  const body = Buffer.from(subscriberId).toString('base64url');
  const sig = createHmac('sha256', key).update(`unsub:${body}`).digest('base64url');
  return `${body}.${sig}`;
}

export function readUnsubscribe(token: string | undefined | null): string | null {
  const key = secret();
  if (!key || !token) return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = createHmac('sha256', key).update(`unsub:${body}`).digest('base64url');
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const id = Buffer.from(body, 'base64url').toString('utf8');
    return id || null;
  } catch {
    return null;
  }
}
