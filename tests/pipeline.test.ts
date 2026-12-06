import { afterEach, describe, expect, it } from 'vitest';
import { deliverEmailBatch, enqueueMatches } from '@/lib/jobs/pipeline';
import { memoryStore, resetMemory, SEEDED_JOB_ID } from '@/lib/store/memory';
import { signSession, readSession } from '@/lib/session';

afterEach(() => {
  resetMemory();
});

describe('notification queue', () => {
  it('emails only confirmed subscribers who match, once', async () => {
    viStubSecret();
    const job = await memoryStore.getJob(SEEDED_JOB_ID);
    expect(await enqueueMatches(memoryStore, job!)).toBe(1);
    expect(await enqueueMatches(memoryStore, job!)).toBe(0);
    const sent: string[] = [];
    const result = await deliverEmailBatch({
      store: memoryStore,
      limit: 10,
      site: 'http://127.0.0.1:3000',
      send: async (message) => { sent.push(message.to); },
    });
    expect(result).toMatchObject({ sent: 1, failed: 0 });
    expect(sent).toEqual(['rani@example.com']);
  });
});

describe('admin session', () => {
  it('round-trips an allowlisted email and rejects a bad signature', () => {
    viStubSecret();
    const token = signSession('admin@tali.test');
    expect(readSession(token)?.email).toBe('admin@tali.test');
    expect(readSession(`${token}x`)).toBeNull();
  });
});

function viStubSecret() {
  process.env.SESSION_SECRET = 'test-session-secret-32';
}
