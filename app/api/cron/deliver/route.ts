import { NextResponse } from 'next/server';
import { sendEmail } from '@/lib/email/send';
import { env } from '@/lib/env';
import { deliverEmailBatch, retrySheetWrites } from '@/lib/jobs/pipeline';
import { NOTIFY_BATCH } from '@/lib/limits';
import { googleSheets, sheetsConfigured } from '@/lib/sheets/google';
import { siteUrl } from '@/lib/site';
import { getStore } from '@/lib/store';

export async function POST(request: Request) {
  const secret = env('CRON_SECRET');
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const store = getStore();
  const sheets = await retrySheetWrites(store, sheetsConfigured() ? googleSheets() : null, NOTIFY_BATCH);
  const email = await deliverEmailBatch({ store, limit: NOTIFY_BATCH, send: sendEmail, site: await siteUrl() });
  return NextResponse.json({ sheets, email });
}
