// In-app browsers (Instagram, Threads, Facebook, TikTok, LINE) and older Android WebViews.
// Public pages must keep working inside them. The hint is optional and never blocks the page.
// This script only fills the "open in browser" link. It does not navigate on its own.

export type InAppApp = 'threads' | 'instagram' | 'facebook' | 'tiktok' | 'line' | 'other';
export type InAppBrowser = { app: InAppApp; os: 'android' | 'ios' | 'other' };

const APPS: [InAppApp, RegExp][] = [
  ['threads', /Barcelona/],
  ['instagram', /Instagram/],
  ['facebook', /FBAN|FBAV|FB_IAB|FBIOS|\[FB/],
  ['tiktok', /musical_ly|BytedanceWebview|TikTok|trill_/i],
  ['line', /\bLine\//],
];

/** The in-app browser behind a user agent, or null for a normal browser. */
export function detectInApp(ua: string | null | undefined): InAppBrowser | null {
  if (!ua) return null;
  const os = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : 'other';
  const hit = APPS.find(([, re]) => re.test(ua));
  if (hit) return { app: hit[0], os };
  if (os === 'android' && /; wv\)/.test(ua)) return { app: 'other', os };
  return null;
}

/** Plain ES5. Sets the hint link, never redirects. */
export const HINT_SCRIPT = `(function(){try{
var a=document.getElementById('tali-open-browser');
if(!a)return;
var l=window.location,os=a.getAttribute('data-os');
if(os==='android'){
var here=l.host+l.pathname+l.search+l.hash;
a.href='intent://'+here+'#Intent;scheme='+l.protocol.replace(':','')+';package=com.android.chrome;end';
}else if(os==='ios'){a.href='x-safari-'+l.href;}
}catch(e){}})();`;
