import 'server-only';
import { createSign } from 'node:crypto';
import { env } from '@/lib/env';

export type SheetClient = {
  configured(): boolean;
  create(title: string, headers: string[]): Promise<{ id: string; url: string }>;
  readHeaders(spreadsheetId: string): Promise<string[]>;
  writeHeaders(spreadsheetId: string, headers: string[]): Promise<void>;
  append(spreadsheetId: string, row: string[]): Promise<void>;
  share(spreadsheetId: string, emails: string[]): Promise<void>;
};

type Token = { access: string; exp: number };
let cached: Token | null = null;

function privateKey(): string | null {
  const raw = env('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
  if (!raw) return null;
  const pem = raw.includes('\\n') ? raw.replace(/\\n/g, '\n') : raw;
  return pem.includes('BEGIN') ? pem : null;
}

export function sheetsConfigured(): boolean {
  return !!(env('GOOGLE_SERVICE_ACCOUNT_EMAIL') && privateKey());
}

function b64url(value: Buffer | string): string {
  const buf = typeof value === 'string' ? Buffer.from(value) : value;
  return buf.toString('base64url');
}

async function accessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.access;
  const email = env('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const key = privateKey();
  if (!email || !key) throw new Error('sheets_not_configured');
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = `${header}.${payload}`;
  const sign = createSign('RSA-SHA256');
  sign.update(unsigned);
  const assertion = `${unsigned}.${b64url(sign.sign(key))}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!res.ok) throw new Error(`google_token_${res.status}`);
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw new Error('google_token_missing');
  cached = { access: json.access_token, exp: now + (json.expires_in ?? 3600) };
  return json.access_token;
}

async function api(url: string, init?: RequestInit): Promise<Response> {
  const token = await accessToken();
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`google_${res.status}:${detail}`);
  }
  return res;
}

export function googleSheets(): SheetClient {
  return {
    configured: sheetsConfigured,
    async create(title, headers) {
      const res = await api('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        body: JSON.stringify({
          properties: { title: title.slice(0, 100) },
          sheets: [{ properties: { title: 'Responses' } }],
        }),
      });
      const json = (await res.json()) as { spreadsheetId?: string; spreadsheetUrl?: string };
      if (!json.spreadsheetId) throw new Error('google_sheet_missing');
      await this.writeHeaders(json.spreadsheetId, headers);
      return {
        id: json.spreadsheetId,
        url: json.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${json.spreadsheetId}`,
      };
    },
    async readHeaders(spreadsheetId) {
      const res = await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Responses!1:1`);
      const json = (await res.json()) as { values?: string[][] };
      return (json.values?.[0] ?? []).map(String);
    },
    async writeHeaders(spreadsheetId, headers) {
      const range = `Responses!A1:${columnName(headers.length)}1`;
      await api(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
        method: 'PUT',
        body: JSON.stringify({ values: [headers] }),
      });
    },
    async append(spreadsheetId, row) {
      await api(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Responses!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        { method: 'POST', body: JSON.stringify({ values: [row] }) },
      );
    },
    async share(spreadsheetId, emails) {
      for (const email of emails) {
        await api(`https://www.googleapis.com/drive/v3/files/${spreadsheetId}/permissions?sendNotificationEmail=false`, {
          method: 'POST',
          body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email }),
        });
      }
    },
  };
}

function columnName(count: number): string {
  let n = Math.max(count, 1);
  let name = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/** Emails that should be able to open a sheet the service account creates. */
export function sheetShareEmails(adminEmail?: string): string[] {
  const extra = (env('GOOGLE_SHEET_SHARE_WITH') ?? '').split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
  const all = adminEmail ? [adminEmail.trim().toLowerCase(), ...extra] : extra;
  return [...new Set(all)];
}
