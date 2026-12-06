import { NextResponse } from 'next/server';

/** 303 so a refresh does not submit the form again. Uses the public host, not an internal one. */
export function formRedirect(request: Request, path: string) {
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? 'localhost:3000').split(',')[0].trim();
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? (local ? 'http' : 'https');
  return NextResponse.redirect(`${proto}://${host}${path}`, 303);
}
