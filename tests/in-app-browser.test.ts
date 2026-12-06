import { describe, expect, it } from 'vitest';
import { detectInApp, HINT_SCRIPT } from '@/lib/in-app-browser';

describe('detectInApp', () => {
  it('recognises the in-app browsers the public pages must survive', () => {
    expect(detectInApp('Mozilla/5.0 Instagram 200.0 Android')?.app).toBe('instagram');
    expect(detectInApp('Mozilla/5.0 (Linux; Android 12) Chrome/96 Mobile Instagram 200 Barcelona')?.app).toBe('threads');
    expect(detectInApp('Mozilla/5.0 [FB_IAB/FB4A;FBAV/350]')?.app).toBe('facebook');
    expect(detectInApp('Mozilla/5.0 BytedanceWebview/1')?.app).toBe('tiktok');
    expect(detectInApp('Mozilla/5.0 (Linux; Android 10; wv) AppleWebKit Chrome/80')?.app).toBe('other');
    expect(detectInApp('Mozilla/5.0 (Linux; Android 10) Chrome/120 Mobile Safari')).toBeNull();
  });

  it('does not navigate by itself', () => {
    expect(HINT_SCRIPT).not.toContain('location.href=');
    expect(HINT_SCRIPT).toContain('tali-open-browser');
  });
});
