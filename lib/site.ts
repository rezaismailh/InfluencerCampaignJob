import { headers } from 'next/headers';
import { env } from './env';

export async function siteUrl(): Promise<string> {
  const configured = env('NEXT_PUBLIC_SITE_URL')?.replace(/\/$/, '');
  if (configured) return configured;
  try {
    const h = await headers();
    const host = (h.get('x-forwarded-host') ?? h.get('host'))?.split(',')[0]?.trim();
    if (host) {
      const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
      const proto = h.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? (local ? 'http' : 'https');
      return `${proto}://${host}`;
    }
  } catch {
    // Called outside a request.
  }
  return 'http://localhost:3000';
}

export function fixedAdminCode(): string | null {
  if (env('DATA_DRIVER') !== 'memory') return null;
  const code = env('E2E_ADMIN_CODE');
  if (!code || !/^\d{6}$/.test(code)) return null;
  return code;
}
