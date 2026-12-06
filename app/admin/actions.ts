'use server';

import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import { sendEmail } from '@/lib/email/send';
import { parseJobWrite } from '@/lib/job-schema';
import { deliverEmailBatch, enqueueMatches, ensureSheet, retrySheetWrites } from '@/lib/jobs/pipeline';
import { NOTIFY_BATCH } from '@/lib/limits';
import { googleSheets, sheetShareEmails, sheetsConfigured } from '@/lib/sheets/google';
import { siteUrl } from '@/lib/site';
import { getStore } from '@/lib/store';
import { localeParam, withQuery } from '@/lib/url';

export async function saveJobAction(formData: FormData) {
  const admin = await requireAdmin();
  const lang = localeParam(formData);
  const id = String(formData.get('id') ?? '');
  const intent = String(formData.get('intent') ?? 'save');
  function fail(error: string): never {
    redirect(withQuery(id ? `/admin/job/${id}/ubah` : '/admin/job/baru', { lang, error }));
  }

  let rawForm: unknown = [];
  let rawCriteria: unknown = {};
  try {
    rawForm = JSON.parse(String(formData.get('form_json') ?? '[]'));
    rawCriteria = JSON.parse(String(formData.get('criteria_json') ?? '{}'));
  } catch {
    fail('invalid_criteria');
  }
  const deadlineRaw = String(formData.get('deadline') ?? '').trim();
  const parsed = parseJobWrite({
    title: { id: String(formData.get('title_id') ?? ''), en: String(formData.get('title_en') ?? '') },
    description: { id: String(formData.get('description_id') ?? ''), en: String(formData.get('description_en') ?? '') },
    brand: String(formData.get('brand') ?? ''),
    deadline: deadlineRaw || null,
    compensation: { id: String(formData.get('compensation_id') ?? ''), en: String(formData.get('compensation_en') ?? '') },
    form: rawForm,
    criteria: rawCriteria,
  }, intent === 'publish' ? 'publish' : 'save', formData.get('confirm_all') === 'yes');
  if (!parsed.ok) fail(parsed.error);

  const store = getStore();
  const saved = await store.saveJob({ id: id || undefined, ...parsed.value });

  if (intent !== 'publish') redirect(withQuery(`/admin/job/${saved.id}`, { lang, status: 'saved' }));

  const published = await store.setJobStatus(saved.id, 'published');
  let sheetError = '';
  try {
    await ensureSheet(store, sheetsConfigured() ? googleSheets() : null, published, sheetShareEmails(admin.email));
  } catch (error) {
    console.error('sheet', error instanceof Error ? error.message : error);
    sheetError = 'sheets_not_configured';
  }
  const current = (await store.getJob(published.id)) ?? published;
  const queued = await enqueueMatches(store, current);
  const delivered = await deliverEmailBatch({ store, limit: NOTIFY_BATCH, send: sendEmail, site: await siteUrl() });
  redirect(withQuery(`/admin/job/${published.id}`, { lang, status: 'published', queued, sent: delivered.sent, error: sheetError }));
}

async function jobOrRedirect(id: string, lang: 'id' | 'en') {
  const job = await getStore().getJob(id);
  if (!job) redirect(withQuery('/admin', { lang, error: 'not_found' }));
  return job;
}

export async function notifyAction(formData: FormData) {
  await requireAdmin();
  const lang = localeParam(formData);
  const id = String(formData.get('id') ?? '');
  const store = getStore();
  const job = await jobOrRedirect(id, lang);
  if (job.status !== 'published') redirect(withQuery(`/admin/job/${id}`, { lang, error: 'job_not_open' }));
  const queued = await enqueueMatches(store, job);
  const delivered = await deliverEmailBatch({ store, limit: NOTIFY_BATCH, send: sendEmail, site: await siteUrl() });
  const status = queued === 0 && delivered.sent === 0 ? 'nomatch' : 'notified';
  redirect(withQuery(`/admin/job/${id}`, { lang, status, queued, sent: delivered.sent }));
}

export async function closeAction(formData: FormData) {
  await requireAdmin();
  const lang = localeParam(formData);
  const id = String(formData.get('id') ?? '');
  await getStore().setJobStatus(id, 'closed');
  redirect(withQuery(`/admin/job/${id}`, { lang, status: 'closed' }));
}

export async function retrySheetAction(formData: FormData) {
  const admin = await requireAdmin();
  const lang = localeParam(formData);
  const id = String(formData.get('id') ?? '');
  const store = getStore();
  const job = await jobOrRedirect(id, lang);
  const client = sheetsConfigured() ? googleSheets() : null;
  try {
    await ensureSheet(store, client, job, sheetShareEmails(admin.email));
  } catch (error) {
    console.error('sheet', error instanceof Error ? error.message : error);
    redirect(withQuery(`/admin/job/${id}`, { lang, error: 'sheets_not_configured' }));
  }
  await retrySheetWrites(store, client, NOTIFY_BATCH);
  redirect(withQuery(`/admin/job/${id}`, { lang, status: 'sheet' }));
}
