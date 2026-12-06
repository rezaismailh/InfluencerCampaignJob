import { deadlineOpen } from '@/lib/dates';
import { jobAlertEmail } from '@/lib/email/compose';
import type { EmailMessage } from '@/lib/email/template';
import { matchesCriteria } from '@/lib/match';
import { readUnsubscribe, signUnsubscribe } from '@/lib/session';
import type { SheetClient } from '@/lib/sheets/google';
import { appendResponse } from '@/lib/sheets/sync';
import { desiredHeaders } from '@/lib/sheets/rows';
import type { Job } from '@/lib/types';
import type { Store } from '@/lib/store/types';

export async function enqueueMatches(store: Store, job: Job): Promise<number> {
  if (job.status !== 'published') return 0;
  const people = await store.listMatchable();
  const ids = people.filter((person) => matchesCriteria(person, job.criteria)).map((person) => person.id);
  return store.enqueue(job.id, ids);
}

export async function ensureSheet(store: Store, client: SheetClient | null, job: Job, shareWith: string[]): Promise<Job> {
  if (!client?.configured() || job.sheetId) return job;
  const created = await client.create(
    `Tali — ${job.brand} — ${job.title.en || job.title.id}`,
    desiredHeaders(job.form),
  );
  if (shareWith.length) {
    try {
      await client.share(created.id, shareWith);
    } catch (error) {
      console.error('sheet share failed', error instanceof Error ? error.message : error);
    }
  }
  await store.setJobSheet(job.id, created.id, created.url);
  return { ...job, sheetId: created.id, sheetUrl: created.url };
}

export async function writeResponse(store: Store, client: SheetClient | null, job: Job, responseId: string): Promise<void> {
  const rows = await store.listResponses(job.id);
  const response = rows.find((row) => row.id === responseId);
  if (!response) return;
  if (!client?.configured() || !job.sheetId) {
    await store.markSheet(response.id, 'failed', 'sheets_not_configured');
    return;
  }
  try {
    await appendResponse(client, job.sheetId, job.form, response);
    await store.markSheet(response.id, 'written', null);
  } catch (error) {
    await store.markSheet(response.id, 'failed', error instanceof Error ? error.message.slice(0, 300) : 'sheet_failed');
  }
}

export async function retrySheetWrites(store: Store, client: SheetClient | null, limit: number): Promise<{ written: number; failed: number }> {
  if (!client?.configured()) return { written: 0, failed: 0 };
  const claimed = await store.claimSheetWrites(limit);
  let written = 0;
  let failed = 0;
  for (const response of claimed) {
    const job = await store.getJob(response.jobId);
    if (!job?.sheetId) {
      await store.markSheet(response.id, 'failed', 'sheets_not_configured');
      failed += 1;
      continue;
    }
    try {
      await appendResponse(client, job.sheetId, job.form, response);
      await store.markSheet(response.id, 'written', null);
      written += 1;
    } catch (error) {
      await store.markSheet(response.id, 'failed', error instanceof Error ? error.message.slice(0, 300) : 'sheet_failed');
      failed += 1;
    }
  }
  return { written, failed };
}

export async function deliverEmailBatch(opts: {
  store: Store;
  limit: number;
  send: (message: EmailMessage) => Promise<void>;
  site: string;
}): Promise<{ sent: number; failed: number; skipped: number }> {
  const claimed = await opts.store.claimNotifications(opts.limit);
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const item of claimed) {
    const [job, subscriber] = await Promise.all([
      opts.store.getJob(item.jobId),
      opts.store.getSubscriber(item.subscriberId),
    ]);
    if (!job || job.status !== 'published' || !deadlineOpen(job.deadline) || !subscriber || !matchesCriteria(subscriber, job.criteria)) {
      await opts.store.markNotification(item.id, 'skipped', 'no_longer_matches');
      skipped += 1;
      continue;
    }
    const unsubToken = signUnsubscribe(subscriber.id);
    if (!unsubToken) {
      await opts.store.markNotification(item.id, 'failed', 'session_secret_missing');
      failed += 1;
      continue;
    }
    try {
      await opts.send(jobAlertEmail(
        subscriber,
        job,
        `${opts.site}/job/${job.slug}`,
        `${opts.site}/langganan/berhenti?token=${encodeURIComponent(unsubToken)}`,
      ));
      await opts.store.markNotification(item.id, 'sent', null);
      sent += 1;
    } catch (error) {
      await opts.store.markNotification(item.id, 'failed', error instanceof Error ? error.message.slice(0, 200) : 'send_failed');
      failed += 1;
    }
  }
  return { sent, failed, skipped };
}

export function unsubscribeTarget(token: string): string | null {
  return readUnsubscribe(token);
}
