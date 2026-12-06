'use client';

import { useEffect } from 'react';
import { detectInApp } from '@/lib/in-app-browser';

/**
 * Web push and the old caching worker are off unless ENABLE_PWA=1.
 * Any worker left from the previous app is unregistered so it cannot trap the page.
 * In-app browsers never get a registration.
 */
export function ServiceWorker({ enable }: { enable: boolean }) {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let inApp = false;
    try { inApp = !!detectInApp(navigator.userAgent); } catch { inApp = true; }
    navigator.serviceWorker.getRegistrations().then((regs) => {
      if (inApp || !enable) {
        regs.forEach((reg) => { reg.unregister().catch(() => {}); });
        return;
      }
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }).catch(() => {});
  }, [enable]);
  return null;
}
