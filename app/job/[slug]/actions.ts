import { fileExtension, parseAnswers } from '@/lib/form';
import { writeResponse } from '@/lib/jobs/pipeline';
import { googleSheets, sheetsConfigured } from '@/lib/sheets/google';
import { getStore } from '@/lib/store';
import { localeParam, withQuery } from '@/lib/url';

/** Plain POST handler so the form works when a WebView sends Origin: null. */
export async function handleApply(formData: FormData): Promise<string> {
  const slug = String(formData.get('slug') ?? '');
  const lang = localeParam(formData);
  const back = (params: Record<string, string>) => withQuery(`/job/${slug}`, { ...params, lang });
  if (String(formData.get('company') ?? '').trim()) return back({ status: 'sent' });

  const store = getStore();
  const job = await store.getPublicJob(slug);
  if (!job) return back({ error: 'not_found' });
  if (!job.accepting) return back({ error: 'job_closed' });

  const parsed = parseAnswers(job.form, formData);
  if (!parsed.ok) return back({ error: parsed.error, field: parsed.fieldId ?? '' });

  const fileLinks = [];
  for (const upload of parsed.uploads) {
    const ext = fileExtension(upload.file);
    if (!ext) return back({ error: 'file_type', field: upload.fieldId });
    const bytes = new Uint8Array(await upload.file.arrayBuffer());
    const url = await store.saveFile(job.id, `${upload.fieldId}.${ext}`, upload.file.type || 'application/octet-stream', bytes);
    fileLinks.push({ fieldId: upload.fieldId, url, name: upload.file.name || `${upload.fieldId}.${ext}` });
  }

  try {
    const row = await store.insertResponse({
      jobId: job.id,
      answers: parsed.answers,
      fileLinks,
      locale: lang,
    });
    const full = await store.getJob(job.id);
    if (full) await writeResponse(store, sheetsConfigured() ? googleSheets() : null, full, row.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'job_closed' || message === 'job_not_open' || message === 'not_found') return back({ error: message });
    console.error('apply', message);
    return back({ error: 'generic' });
  }
  return back({ status: 'sent' });
}
