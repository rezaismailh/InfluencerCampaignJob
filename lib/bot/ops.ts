import { sendEmail } from '@/lib/email/send';
import { parseJobWrite } from '@/lib/job-schema';
import { deliverEmailBatch, enqueueMatches, ensureSheet } from '@/lib/jobs/pipeline';
import { NOTIFY_BATCH } from '@/lib/limits';
import { matchesCriteria } from '@/lib/match';
import { googleSheets, sheetShareEmails, sheetsConfigured } from '@/lib/sheets/google';
import { siteUrl } from '@/lib/site';
import { getStore } from '@/lib/store';
import type { Subscriber } from '@/lib/types';
import type { AuditInput, BotKeyPublic, BotScope } from '@/lib/store/types';
import { deadlineOpen } from '@/lib/dates';

export type OpResult = {
  status: number;
  body: unknown;
  action: string;
  target: string | null;
};

const PREVIEW_CAP = 50;

export function subscriberSummary(person: Subscriber) {
  return {
    id: person.id,
    country: person.country,
    region: person.region,
    niches: person.niches,
    platforms: person.platforms,
    tier: person.tier,
    gender: person.gender,
    locale: person.locale,
    status: person.unsubscribedAt ? 'unsubscribed' as const : person.confirmedAt ? 'confirmed' as const : 'pending' as const,
  };
}

async function audit(key: BotKeyPublic, result: OpResult) {
  const event: AuditInput = {
    botKeyId: key.id,
    botName: key.name,
    action: result.action,
    target: result.target,
    ok: result.status < 400,
    detail: { status: result.status, error: (result.body as { error?: string })?.error ?? null },
  };
  await getStore().appendAudit(event);
}

export async function runBotOp(key: BotKeyPublic, scope: BotScope, op: () => Promise<OpResult>): Promise<OpResult> {
  if (!key.scopes.includes(scope)) {
    const denied: OpResult = { status: 403, body: { ok: false, error: 'forbidden' }, action: 'forbidden', target: scope };
    await audit(key, denied);
    return denied;
  }
  try {
    const result = await op();
    await audit(key, result);
    return result;
  } catch (error) {
    console.error('bot op', error instanceof Error ? error.message : error);
    const failed: OpResult = { status: 500, body: { ok: false, error: 'generic' }, action: 'error', target: null };
    await audit(key, failed);
    return failed;
  }
}

export async function listJobsOp(): Promise<OpResult> {
  const jobs = await getStore().listJobs();
  return { status: 200, action: 'list_jobs', target: null, body: { ok: true, jobs } };
}

export async function getJobOp(id: string): Promise<OpResult> {
  const job = await getStore().getJob(id);
  if (!job) return { status: 404, action: 'get_job', target: id, body: { ok: false, error: 'not_found' } };
  return { status: 200, action: 'get_job', target: id, body: { ok: true, job } };
}

export async function createJobOp(input: unknown): Promise<OpResult> {
  const parsed = parseJobWrite(input, 'save');
  if (!parsed.ok) return { status: 400, action: 'create_job', target: null, body: { ok: false, error: parsed.error } };
  const job = await getStore().saveJob(parsed.value);
  return { status: 201, action: 'create_job', target: job.id, body: { ok: true, job } };
}

export async function updateJobOp(id: string, input: unknown): Promise<OpResult> {
  const existing = await getStore().getJob(id);
  if (!existing) return { status: 404, action: 'update_job', target: id, body: { ok: false, error: 'not_found' } };
  const parsed = parseJobWrite(input, 'save');
  if (!parsed.ok) return { status: 400, action: 'update_job', target: id, body: { ok: false, error: parsed.error } };
  const job = await getStore().saveJob({ id, ...parsed.value });
  return { status: 200, action: 'update_job', target: id, body: { ok: true, job } };
}

export async function publishJobOp(id: string, confirmAll: boolean): Promise<OpResult> {
  const store = getStore();
  const existing = await store.getJob(id);
  if (!existing) return { status: 404, action: 'publish_job', target: id, body: { ok: false, error: 'not_found' } };
  const already = existing.status === 'published';
  if (!already) {
    const parsed = parseJobWrite({
      title: existing.title,
      description: existing.description,
      brand: existing.brand,
      deadline: existing.deadline,
      compensation: existing.compensation,
      form: existing.form,
      criteria: existing.criteria,
    }, 'publish', confirmAll);
    if (!parsed.ok) return { status: 400, action: 'publish_job', target: id, body: { ok: false, error: parsed.error } };
    await store.setJobStatus(id, 'published');
  }
  const job = (await store.getJob(id))!;
  try {
    await ensureSheet(store, sheetsConfigured() ? googleSheets() : null, job, sheetShareEmails());
  } catch (error) {
    console.error('sheet', error instanceof Error ? error.message : error);
  }
  const current = (await store.getJob(id)) ?? job;
  const queued = await enqueueMatches(store, current);
  const delivered = await deliverEmailBatch({ store, limit: NOTIFY_BATCH, send: sendEmail, site: await siteUrl() });
  return {
    status: 200,
    action: 'publish_job',
    target: id,
    body: { ok: true, already, job: current, queued, sent: delivered.sent, failed: delivered.failed, skipped: delivered.skipped },
  };
}

export async function closeJobOp(id: string): Promise<OpResult> {
  const store = getStore();
  const existing = await store.getJob(id);
  if (!existing) return { status: 404, action: 'close_job', target: id, body: { ok: false, error: 'not_found' } };
  const already = existing.status === 'closed';
  const job = already ? existing : await store.setJobStatus(id, 'closed');
  return { status: 200, action: 'close_job', target: id, body: { ok: true, already, job } };
}

export async function deleteJobOp(id: string, confirm: boolean): Promise<OpResult> {
  if (confirm !== true) return { status: 400, action: 'delete_job', target: id, body: { ok: false, error: 'confirm_required' } };
  const removed = await getStore().deleteJob(id);
  if (!removed) return { status: 404, action: 'delete_job', target: id, body: { ok: false, error: 'not_found' } };
  return { status: 200, action: 'delete_job', target: id, body: { ok: true } };
}

export async function listResponsesOp(id: string): Promise<OpResult> {
  const job = await getStore().getJob(id);
  if (!job) return { status: 404, action: 'list_responses', target: id, body: { ok: false, error: 'not_found' } };
  const responses = await getStore().listResponses(id);
  return {
    status: 200,
    action: 'list_responses',
    target: id,
    body: { ok: true, sheetUrl: job.sheetUrl, sheetId: job.sheetId, responses },
  };
}

export async function previewNotifyOp(id: string): Promise<OpResult> {
  const job = await getStore().getJob(id);
  if (!job) return { status: 404, action: 'preview_notify', target: id, body: { ok: false, error: 'not_found' } };
  const people = (await getStore().listMatchable()).filter((person) => matchesCriteria(person, job.criteria));
  return {
    status: 200,
    action: 'preview_notify',
    target: id,
    body: {
      ok: true,
      count: people.length,
      accepting: job.status === 'published' && deadlineOpen(job.deadline),
      matches: people.slice(0, PREVIEW_CAP).map(subscriberSummary),
    },
  };
}

export async function sendNotifyOp(id: string, confirm: boolean): Promise<OpResult> {
  if (confirm !== true) return { status: 400, action: 'send_notify', target: id, body: { ok: false, error: 'confirm_required' } };
  const store = getStore();
  const job = await store.getJob(id);
  if (!job) return { status: 404, action: 'send_notify', target: id, body: { ok: false, error: 'not_found' } };
  if (job.status !== 'published' || !deadlineOpen(job.deadline)) {
    return { status: 400, action: 'send_notify', target: id, body: { ok: false, error: 'job_not_open' } };
  }
  const queued = await enqueueMatches(store, job);
  const delivered = await deliverEmailBatch({ store, limit: NOTIFY_BATCH, send: sendEmail, site: await siteUrl() });
  return {
    status: 200,
    action: 'send_notify',
    target: id,
    body: { ok: true, queued, sent: delivered.sent, failed: delivered.failed, skipped: delivered.skipped },
  };
}

export async function listSubscribersOp(query: { q?: string; country?: string; niche?: string; platform?: string; tier?: string; limit?: number }): Promise<OpResult> {
  const q = (query.q ?? '').trim().toLowerCase();
  const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
  const people = (await getStore().listSubscribers()).filter((person) => {
    if (query.country && person.country !== query.country.toUpperCase()) return false;
    if (query.niche && !person.niches.includes(query.niche)) return false;
    if (query.platform && !person.platforms.some((item) => item.platform === query.platform)) return false;
    if (query.tier && person.tier !== query.tier) return false;
    if (!q) return true;
    const hay = [person.country, person.region, ...person.niches, ...person.platforms.map((item) => `${item.platform} ${item.username}`), person.tier, person.gender].join(' ').toLowerCase();
    return hay.includes(q);
  });
  return {
    status: 200,
    action: 'list_subscribers',
    target: q || null,
    body: { ok: true, count: people.length, subscribers: people.slice(0, limit).map(subscriberSummary) },
  };
}

export async function statsOp(): Promise<OpResult> {
  const stats = await getStore().stats();
  return { status: 200, action: 'stats', target: null, body: { ok: true, stats } };
}
