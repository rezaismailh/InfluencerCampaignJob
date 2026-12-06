import 'server-only';
import { randomUUID } from 'node:crypto';
import { normalizeCriteria } from '@/lib/criteria';
import { normalizeForm, type SubscriberInput } from '@/lib/form';
import {
  CONFIRM_TTL_MS,
  EDIT_CODE_TTL_MS,
  EDIT_TOKEN_TTL_MS,
  MAX_CODE_ATTEMPTS,
} from '@/lib/limits';
import { slugify } from '@/lib/slug';
import { createAdminClient } from '@/lib/supabase/admin';
import { hashToken, hashesEqual, randomToken } from '@/lib/tokens';
import type {
  Job,
  JobStatus,
  NotificationRow,
  NotifyStatus,
  PublicJob,
  ResponseRow,
  SheetStatus,
  Subscriber,
} from '@/lib/types';
import type { AppStats, AuditEvent, AuditInput, BotKeyPublic, BotScope, CodeCheck, JobInput, ResponseInput, Store, SubscribeResult } from './types';
import { BOT_SCOPES } from './types';

type Row = Record<string, unknown>;

function db() {
  return createAdminClient();
}

function loc(value: unknown): { id: string; en: string } {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return { id: typeof raw.id === 'string' ? raw.id : '', en: typeof raw.en === 'string' ? raw.en : '' };
}

function mapJob(row: Row): Job {
  return {
    id: String(row.id),
    slug: String(row.slug),
    status: row.status as Job['status'],
    title: loc(row.title),
    description: loc(row.description),
    brand: String(row.brand ?? ''),
    deadline: row.deadline ? String(row.deadline).slice(0, 10) : null,
    compensation: loc(row.compensation),
    form: normalizeForm(row.form),
    criteria: normalizeCriteria(row.criteria),
    sheetId: row.sheet_id ? String(row.sheet_id) : null,
    sheetUrl: row.sheet_url ? String(row.sheet_url) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapPublic(row: Row, accepting: boolean): PublicJob {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: loc(row.title),
    description: loc(row.description),
    brand: String(row.brand ?? ''),
    deadline: row.deadline ? String(row.deadline).slice(0, 10) : null,
    compensation: loc(row.compensation),
    form: normalizeForm(row.form),
    accepting,
  };
}

function mapSubscriber(row: Row): Subscriber {
  const platforms = Array.isArray(row.platforms) ? row.platforms : [];
  return {
    id: String(row.id),
    email: String(row.email),
    country: String(row.country),
    region: String(row.region ?? ''),
    niches: Array.isArray(row.niches) ? row.niches.filter((n): n is string => typeof n === 'string') : [],
    platforms: platforms
      .filter((p): p is { platform: Subscriber['platforms'][number]['platform']; username: string } => !!p && typeof p === 'object' && typeof (p as Row).username === 'string')
      .map((p) => ({ platform: p.platform, username: p.username })),
    tier: row.tier as Subscriber['tier'],
    gender: row.gender as Subscriber['gender'],
    locale: row.locale === 'en' ? 'en' : 'id',
    consentAt: String(row.consent_at),
    confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
    unsubscribedAt: row.unsubscribed_at ? String(row.unsubscribed_at) : null,
  };
}

function mapResponse(row: Row): ResponseRow {
  return {
    id: String(row.id),
    jobId: String(row.job_id),
    answers: (row.answers && typeof row.answers === 'object' ? row.answers : {}) as ResponseRow['answers'],
    fileLinks: Array.isArray(row.file_links) ? (row.file_links as ResponseRow['fileLinks']) : [],
    locale: String(row.locale ?? 'id'),
    sheetStatus: row.sheet_status as SheetStatus,
    sheetError: row.sheet_error ? String(row.sheet_error) : null,
    sheetAttempts: Number(row.sheet_attempts ?? 0),
    createdAt: String(row.created_at),
  };
}

function mapNotification(row: Row): NotificationRow {
  return {
    id: String(row.id),
    jobId: String(row.job_id),
    subscriberId: String(row.subscriber_id),
    channel: row.channel === 'whatsapp' ? 'whatsapp' : 'email',
    status: row.status as NotifyStatus,
    attempts: Number(row.attempts ?? 0),
    lastError: row.last_error ? String(row.last_error) : null,
    createdAt: String(row.created_at),
    sentAt: row.sent_at ? String(row.sent_at) : null,
    claimedAt: row.claimed_at ? String(row.claimed_at) : null,
  };
}

function profilePatch(input: SubscriberInput) {
  return {
    country: input.country,
    region: input.region,
    niches: input.niches,
    platforms: input.platforms,
    tier: input.tier,
    gender: input.gender,
    locale: input.locale,
  };
}

async function subscriberByEmail(email: string): Promise<Row | null> {
  const { data, error } = await db().from('subscribers').select('*').eq('email', email).maybeSingle();
  if (error) throw new Error(error.message);
  return data as Row | null;
}

export const supabaseStore: Store = {
  async listPublicJobs() {
    const { data, error } = await db().rpc('list_open_jobs');
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map((row) => mapPublic(row, true));
  },
  async getPublicJob(slug) {
    const { data, error } = await db().rpc('get_open_job', { p_slug: slug });
    if (error) throw new Error(error.message);
    const row = ((data ?? []) as Row[])[0];
    if (!row) return null;
    return mapPublic(row, row.accepting === true);
  },
  async listJobs() {
    const { data, error } = await db().from('jobs').select('*').order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapJob);
  },
  async getJob(id) {
    const { data, error } = await db().from('jobs').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapJob(data as Row) : null;
  },
  async saveJob(input: JobInput) {
    const payload = {
      title: input.title,
      description: input.description,
      brand: input.brand,
      deadline: input.deadline,
      compensation: input.compensation,
      form: input.form,
      criteria: input.criteria,
      updated_at: new Date().toISOString(),
    };
    if (input.id) {
      const { data, error } = await db().from('jobs').update(payload).eq('id', input.id).select('*').single();
      if (error) throw new Error(error.message);
      return mapJob(data as Row);
    }
    let slug = slugify(input.title.id || input.title.en || input.brand);
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await db().from('jobs').insert({ ...payload, slug, status: 'draft' }).select('*').single();
      if (!error && data) return mapJob(data as Row);
      if (error?.code !== '23505') throw new Error(error?.message ?? 'save_failed');
      slug = slugify(input.title.id || input.brand);
    }
    throw new Error('save_failed');
  },
  async setJobStatus(id, status: JobStatus) {
    const existing = await this.getJob(id);
    if (!existing) throw new Error('not_found');
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (status === 'published' && !existing.publishedAt) patch.published_at = patch.updated_at;
    const { data, error } = await db().from('jobs').update(patch).eq('id', id).select('*').single();
    if (error) throw new Error(error.message);
    return mapJob(data as Row);
  },
  async setJobSheet(id, sheetId, sheetUrl) {
    const { error } = await db().from('jobs').update({ sheet_id: sheetId, sheet_url: sheetUrl, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw new Error(error.message);
  },
  async insertResponse(input: ResponseInput) {
    const { data, error } = await db().rpc('submit_response', {
      p_job_id: input.jobId,
      p_answers: input.answers,
      p_file_links: input.fileLinks,
      p_locale: input.locale || 'id',
    });
    if (error) {
      const msg = error.message;
      if (msg.includes('job_not_open')) throw new Error('job_not_open');
      if (msg.includes('job_closed')) throw new Error('job_closed');
      if (msg.includes('not_found')) throw new Error('not_found');
      throw new Error(msg);
    }
    const id = String(data);
    const { data: row, error: readError } = await db().from('responses').select('*').eq('id', id).single();
    if (readError) throw new Error(readError.message);
    return mapResponse(row as Row);
  },
  async listResponses(jobId) {
    const { data, error } = await db().from('responses').select('*').eq('job_id', jobId).order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapResponse);
  },
  async claimSheetWrites(limit) {
    const { data, error } = await db().rpc('claim_sheet_writes', { p_limit: limit });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapResponse);
  },
  async markSheet(id, status: SheetStatus, error) {
    const { error: updateError } = await db().from('responses').update({ sheet_status: status, sheet_error: error }).eq('id', id);
    if (updateError) throw new Error(updateError.message);
    await db().from('responses').update({ sheet_attempts: 1 }).eq('id', id).eq('sheet_attempts', 0);
  },
  async saveFile(jobId, filename, contentType, bytes) {
    const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const path = `${jobId}/${randomUUID()}-${safe}`;
    const { error } = await db().storage.from('submissions').upload(path, bytes, { contentType, upsert: false });
    if (error) throw new Error(error.message);
    return db().storage.from('submissions').getPublicUrl(path).data.publicUrl;
  },
  async subscribe(input, now = new Date()): Promise<SubscribeResult> {
    const existing = await subscriberByEmail(input.email);
    if (existing?.confirmed_at && !existing.unsubscribed_at) return { kind: 'already', subscriber: mapSubscriber(existing) };
    const confirmToken = randomToken();
    const patch = {
      ...profilePatch(input),
      confirmed_at: null,
      confirm_token_hash: hashToken(confirmToken),
      confirm_expires_at: new Date(now.getTime() + CONFIRM_TTL_MS).toISOString(),
      updated_at: now.toISOString(),
    };
    if (!existing) {
      const { data, error } = await db().from('subscribers').insert({ ...patch, email: input.email, consent_at: now.toISOString() }).select('*').single();
      if (error) throw new Error(error.message);
      return { kind: 'pending', subscriber: mapSubscriber(data as Row), confirmToken };
    }
    const { data, error } = await db().from('subscribers').update(patch).eq('id', existing.id).select('*').single();
    if (error) throw new Error(error.message);
    return { kind: 'pending', subscriber: mapSubscriber(data as Row), confirmToken };
  },
  async confirmSubscriber(token, now = new Date()) {
    const hash = hashToken(token);
    const { data, error } = await db().from('subscribers').select('*').eq('confirm_token_hash', hash).maybeSingle();
    if (error) throw new Error(error.message);
    const row = data as Row | null;
    if (!row || !row.confirm_expires_at) return 'invalid';
    if (!hashesEqual(String(row.confirm_token_hash), hash)) return 'invalid';
    if (new Date(String(row.confirm_expires_at)).getTime() < now.getTime()) return 'expired';
    const { error: updateError } = await db().from('subscribers').update({
      confirmed_at: now.toISOString(),
      unsubscribed_at: null,
      confirm_token_hash: null,
      confirm_expires_at: null,
      updated_at: now.toISOString(),
    }).eq('id', row.id);
    if (updateError) throw new Error(updateError.message);
    return 'ok';
  },
  async issueEditCode(email, code, now = new Date()) {
    const row = await subscriberByEmail(email);
    if (!row) return null;
    if (row.edit_code_expires_at && new Date(String(row.edit_code_expires_at)).getTime() > now.getTime() + 14 * 60 * 1000) {
      return { subscriber: mapSubscriber(row), sent: false };
    }
    const { data, error } = await db().from('subscribers').update({
      edit_code_hash: hashToken(code),
      edit_code_expires_at: new Date(now.getTime() + EDIT_CODE_TTL_MS).toISOString(),
      edit_attempts: 0,
      updated_at: now.toISOString(),
    }).eq('id', row.id).select('*').single();
    if (error) throw new Error(error.message);
    return { subscriber: mapSubscriber(data as Row), sent: true };
  },
  async verifyEditCode(email, code, now = new Date()): Promise<CodeCheck> {
    const row = await subscriberByEmail(email);
    if (!row?.edit_code_hash || !row.edit_code_expires_at) return { ok: false, error: 'invalid_code' };
    if (Number(row.edit_attempts ?? 0) >= MAX_CODE_ATTEMPTS) return { ok: false, error: 'too_many_attempts' };
    if (new Date(String(row.edit_code_expires_at)).getTime() < now.getTime()) return { ok: false, error: 'code_expired' };
    if (!hashesEqual(String(row.edit_code_hash), hashToken(code))) {
      await db().from('subscribers').update({ edit_attempts: Number(row.edit_attempts ?? 0) + 1 }).eq('id', row.id);
      return { ok: false, error: 'invalid_code' };
    }
    const token = randomToken();
    const { data, error } = await db().from('subscribers').update({
      edit_token_hash: hashToken(token),
      edit_token_expires_at: new Date(now.getTime() + EDIT_TOKEN_TTL_MS).toISOString(),
      edit_code_hash: null,
      edit_attempts: 0,
      updated_at: now.toISOString(),
    }).eq('id', row.id).select('*').single();
    if (error) throw new Error(error.message);
    return { ok: true, token, subscriber: mapSubscriber(data as Row) };
  },
  async subscriberByEditToken(token, now = new Date()) {
    const hash = hashToken(token);
    const { data, error } = await db().from('subscribers').select('*').eq('edit_token_hash', hash).maybeSingle();
    if (error) throw new Error(error.message);
    const row = data as Row | null;
    if (!row?.edit_token_expires_at || new Date(String(row.edit_token_expires_at)).getTime() < now.getTime()) return null;
    if (!hashesEqual(String(row.edit_token_hash), hash)) return null;
    return mapSubscriber(row);
  },
  async updateSubscriber(token, input, now = new Date()) {
    const current = await this.subscriberByEditToken(token, now);
    if (!current) return null;
    const hash = hashToken(token);
    const { data, error } = await db().from('subscribers').update({ ...profilePatch(input), updated_at: now.toISOString() }).eq('edit_token_hash', hash).select('*').single();
    if (error) throw new Error(error.message);
    return mapSubscriber(data as Row);
  },
  async unsubscribe(id) {
    const { data, error } = await db().from('subscribers').update({
      unsubscribed_at: new Date().toISOString(),
      confirmed_at: null,
      updated_at: new Date().toISOString(),
    }).eq('id', id).select('id');
    if (error) throw new Error(error.message);
    return !!data?.length;
  },
  async getSubscriber(id) {
    const { data, error } = await db().from('subscribers').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSubscriber(data as Row) : null;
  },
  async listSubscribers() {
    const { data, error } = await db().from('subscribers').select('*').order('email');
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapSubscriber);
  },
  async listMatchable() {
    const { data, error } = await db().from('subscribers').select('*').not('confirmed_at', 'is', null).is('unsubscribed_at', null);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapSubscriber);
  },
  async enqueue(jobId, subscriberIds) {
    let added = 0;
    for (const subscriberId of subscriberIds) {
      const { error } = await db().from('notification_queue').insert({ job_id: jobId, subscriber_id: subscriberId, channel: 'email' });
      if (!error) added += 1;
      else if (error.code !== '23505') throw new Error(error.message);
    }
    return added;
  },
  async claimNotifications(limit) {
    const { data, error } = await db().rpc('claim_notifications', { p_limit: limit });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapNotification);
  },
  async markNotification(id, status: NotifyStatus, error) {
    const patch: Record<string, unknown> = { status, last_error: error };
    if (status === 'sent') patch.sent_at = new Date().toISOString();
    const { error: updateError } = await db().from('notification_queue').update(patch).eq('id', id);
    if (updateError) throw new Error(updateError.message);
  },
  async saveAdminCode(email, codeHash, expiresAt, now = new Date()) {
    const key = email.toLowerCase();
    const existing = await this.adminCode(key);
    if (existing && new Date(existing.expiresAt).getTime() > now.getTime() + 9 * 60 * 1000) return 'kept';
    const { error } = await db().from('admin_codes').upsert({ email: key, code_hash: codeHash, expires_at: expiresAt, attempts: 0 });
    if (error) throw new Error(error.message);
    return 'saved';
  },
  async adminCode(email) {
    const { data, error } = await db().from('admin_codes').select('*').eq('email', email.toLowerCase()).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const row = data as Row;
    return { codeHash: String(row.code_hash), expiresAt: String(row.expires_at), attempts: Number(row.attempts ?? 0) };
  },
  async bumpAdminAttempt(email) {
    const current = await this.adminCode(email);
    if (!current) return 0;
    const attempts = current.attempts + 1;
    const { error } = await db().from('admin_codes').update({ attempts }).eq('email', email.toLowerCase());
    if (error) throw new Error(error.message);
    return attempts;
  },
  async clearAdminCode(email) {
    const { error } = await db().from('admin_codes').delete().eq('email', email.toLowerCase());
    if (error) throw new Error(error.message);
  },
  async deleteJob(id) {
    const { data, error } = await db().from('jobs').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  },
  async stats() {
    const jobs = await countBy('jobs', 'status');
    const subscribers = await db().from('subscribers').select('confirmed_at, unsubscribed_at');
    if (subscribers.error) throw new Error(subscribers.error.message);
    const rows = (subscribers.data ?? []) as Row[];
    const notes = await countBy('notification_queue', 'status');
    const responses = await db().from('responses').select('*', { count: 'exact', head: true });
    if (responses.error) throw new Error(responses.error.message);
    return {
      jobs: { draft: jobs.draft ?? 0, published: jobs.published ?? 0, closed: jobs.closed ?? 0 },
      subscribers: {
        confirmed: rows.filter((row) => row.confirmed_at && !row.unsubscribed_at).length,
        pending: rows.filter((row) => !row.confirmed_at && !row.unsubscribed_at).length,
        unsubscribed: rows.filter((row) => row.unsubscribed_at).length,
      },
      responses: responses.count ?? 0,
      notifications: {
        pending: notes.pending ?? 0,
        sending: notes.sending ?? 0,
        sent: notes.sent ?? 0,
        failed: notes.failed ?? 0,
        skipped: notes.skipped ?? 0,
      },
    } satisfies AppStats;
  },
  async createBotKey(input) {
    const { data, error } = await db().from('bot_keys').insert({
      name: input.name,
      key_hash: input.keyHash,
      prefix: input.prefix,
      scopes: input.scopes,
    }).select('id, name, prefix, scopes, created_at, last_used_at, revoked_at').single();
    if (error) throw new Error(error.message);
    return mapBotKey(data as Row);
  },
  async listBotKeys() {
    const { data, error } = await db().from('bot_keys').select('id, name, prefix, scopes, created_at, last_used_at, revoked_at').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map(mapBotKey);
  },
  async findBotKeyByHash(keyHash) {
    const { data, error } = await db().from('bot_keys').select('id, name, prefix, scopes, created_at, last_used_at, revoked_at').eq('key_hash', keyHash).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapBotKey(data as Row) : null;
  },
  async touchBotKey(id, at = new Date()) {
    const { error } = await db().from('bot_keys').update({ last_used_at: at.toISOString() }).eq('id', id);
    if (error) throw new Error(error.message);
  },
  async revokeBotKey(id, at = new Date()) {
    const { data, error } = await db().from('bot_keys').update({ revoked_at: at.toISOString() }).eq('id', id).is('revoked_at', null).select('id');
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  },
  async appendAudit(event: AuditInput) {
    const { error } = await db().from('audit_events').insert({
      bot_key_id: event.botKeyId,
      bot_name: event.botName,
      action: event.action,
      target: event.target,
      ok: event.ok,
      detail: event.detail ?? {},
    });
    if (error) throw new Error(error.message);
  },
  async listAudit(limit = 100) {
    const { data, error } = await db().from('audit_events').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) throw new Error(error.message);
    return ((data ?? []) as Row[]).map((row) => ({
      id: String(row.id),
      botKeyId: row.bot_key_id ? String(row.bot_key_id) : null,
      botName: String(row.bot_name),
      action: String(row.action),
      target: row.target ? String(row.target) : null,
      ok: row.ok === true,
      detail: (row.detail && typeof row.detail === 'object' ? row.detail : {}) as Record<string, unknown>,
      createdAt: String(row.created_at),
    } satisfies AuditEvent));
  },
};

function scopesOf(value: unknown): BotScope[] {
  if (!Array.isArray(value)) return ['read'];
  const scopes = value.filter((item): item is BotScope => typeof item === 'string' && (BOT_SCOPES as readonly string[]).includes(item));
  return scopes.includes('read') ? scopes : ['read', ...scopes];
}

function mapBotKey(row: Row): BotKeyPublic {
  return {
    id: String(row.id),
    name: String(row.name),
    prefix: String(row.prefix),
    scopes: scopesOf(row.scopes),
    createdAt: String(row.created_at),
    lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
    revokedAt: row.revoked_at ? String(row.revoked_at) : null,
  };
}

async function countBy(table: 'jobs' | 'notification_queue', column: 'status'): Promise<Record<string, number>> {
  const { data, error } = await db().from(table).select(column);
  if (error) throw new Error(error.message);
  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as Row[]) {
    const key = String(row[column] ?? '');
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
