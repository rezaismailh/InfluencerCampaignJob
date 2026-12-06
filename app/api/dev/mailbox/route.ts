import { NextResponse } from 'next/server';
import { lastMail } from '@/lib/email/send';
import { env } from '@/lib/env';

/** Test-only inbox. Refuses to answer unless the process is the in-memory driver. */
export async function GET(request: Request) {
  if (env('DATA_DRIVER') !== 'memory') return new NextResponse(null, { status: 404 });
  const to = new URL(request.url).searchParams.get('to') ?? '';
  return NextResponse.json({ mail: lastMail(to) });
}
