'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';
import { parseCriteriaJson } from '@/lib/criteria';
import { sendEmail } from '@/lib/email/send';
import { normalizeForm, validateFields } from '@/lib/form';
import { deliverEmailBatch, enqueueMatches, ensureSheet, retrySheetWrites } from '@/lib/jobs/pipeline';
import { NOTIFY_BATCH } from '@/lib/limits';
import { googleSheets, sheetShareEmails, sheetsConfigured } from '@/lib/sheets/google';
import { siteUrl } from '@/lib/site';
import { getStore } from '@/lib/store';
import { criteriaIsOpen } from '@/lib/types';
import { localeParam, withQuery } from '@/lib/url';

const textFields = z.object({
  titleId: z.string().trim().min(1).max(160),
  titleEn: z.string().trim().min(1).max(160),
  brand: z.string().trim().min(1).max(80),
});

export async function saveJobAction(formData: FormData) {
  const admin = await requireAdmin();
  const lang = localeParam(formData);
  const id = String(formData.get('id') ?? '');
  const intent = String(formData.get('intent') ?? 'save');
  function fail(error: string): never {
    redirect(withQuery(id ? `/admin/job/${id}/ubah` : '/admin/job/baru', { lang, error }));
  }

  const title = { id: String(formData.get('title_id') ?? ''), en: String(formData.get('title_en') ?? '') };
  const brand = String(formData.get('brand') ?? '');
  const checked = textFields.safeParse({ titleId: title.id, titleEn: title.en, brand });
  if (!checked.success) {
    const path = String(checked.error.issues[0]?.path[0] ?? '');
    fail(path === 'brand' ? 'brand_required' : 'title_required');
  }

  let form;
  let criteria;
  try {
    form = normalizeForm(JSON.parse(String(formData.get('form_json') ?? '[]')));
    const parsedCriteria = parseCriteriaJson(String(formData.get('criteria_json') ?? '{}'));
    if (!parsedCriteria.ok) fail(parsedCriteria.error);
    criteria = parsedCriteria.criteria;
  } catch {
    fail('invalid_criteria');
  }

  const fieldError = validateFields(form, intent === 'publish' ? 'publish' : 'save');
  if (fieldError) fail(fieldError);
  if (intent === 'publish' && criteriaIsOpen(criteria) && formData.get('confirm_all') !== 'yes') fail('criteria_confirm');

  const deadlineRaw = String(formData.get('deadline') ?? '').trim();
  const store = getStore();
  const saved = await store.saveJob({
    id: id || undefined,
    title: { id: checked.data.titleId, en: checked.data.titleEn },
    description: {
      id: String(formData.get('description_id') ?? '').trim().slice(0, 5000),
      en: String(formData.get('description_en') ?? '').trim().slice(0, 5000),
    },
    brand: checked.data.brand,
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(deadlineRaw) ? deadlineRaw : null,
    compensation: {
      id: String(formData.get('compensation_id') ?? '').trim().slice(0, 300),
      en: String(formData.get('compensation_en') ?? '').trim().slice(0, 300),
    },
    form,
    criteria,
  });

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
