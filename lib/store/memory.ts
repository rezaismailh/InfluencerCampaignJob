import { randomUUID } from 'node:crypto';
import { deadlineOpen } from '@/lib/dates';
import type { SubscriberInput } from '@/lib/form';
import { hashToken, randomToken } from '@/lib/tokens';
import { hashesEqual } from '@/lib/tokens';
import {
  CONFIRM_TTL_MS,
  EDIT_CODE_TTL_MS,
  EDIT_TOKEN_TTL_MS,
  EMAIL_ATTEMPT_LIMIT,
  MAX_CODE_ATTEMPTS,
  SHEET_ATTEMPT_LIMIT,
} from '@/lib/limits';
import { slugify } from '@/lib/slug';
import type {
  FormField,
  Job,
  JobStatus,
  NotificationRow,
  NotifyStatus,
  PublicJob,
  ResponseRow,
  SheetStatus,
  Subscriber,
} from '@/lib/types';
import { emptyCriteria } from '@/lib/types';
import type { AdminCode, AppStats, AuditEvent, AuditInput, BotKeyPublic, CodeCheck, JobInput, ResponseInput, Store, SubscribeResult } from './types';

export const SEEDED_JOB_ID = '00000000-0000-4000-8000-000000000001';
export const SEEDED_DRAFT_ID = '00000000-0000-4000-8000-000000000002';
export const SEEDED_SLUG = 'ulasan-skincare';

type SecretSubscriber = Subscriber & {
  confirmTokenHash: string | null;
  confirmExpiresAt: string | null;
  editCodeHash: string | null;
  editCodeExpiresAt: string | null;
  editAttempts: number;
  editTokenHash: string | null;
  editTokenExpiresAt: string | null;
};

type StoredBotKey = BotKeyPublic & { keyHash: string };

type State = {
  jobs: Job[];
  responses: ResponseRow[];
  subscribers: SecretSubscriber[];
  notifications: NotificationRow[];
  adminCodes: Map<string, AdminCode>;
  botKeys: StoredBotKey[];
  audit: AuditEvent[];
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toPublic(row: SecretSubscriber): Subscriber {
  return {
    id: row.id,
    email: row.email,
    country: row.country,
    region: row.region,
    niches: [...row.niches],
    platforms: row.platforms.map((p) => ({ ...p })),
    tier: row.tier,
    gender: row.gender,
    locale: row.locale,
    consentAt: row.consentAt,
    confirmedAt: row.confirmedAt,
    unsubscribedAt: row.unsubscribedAt,
  };
}

function field(partial: Pick<FormField, 'id' | 'type' | 'label' | 'required'> & { help?: FormField['help']; options?: FormField['options'] }): FormField {
  return { help: { id: '', en: '' }, options: [], ...partial };
}

function seedJob(): Job {
  const now = '2026-12-01T00:00:00.000Z';
  return {
    id: SEEDED_JOB_ID,
    slug: SEEDED_SLUG,
    status: 'published',
    title: { id: 'Ulasan skincare', en: 'Skincare review' },
    description: {
      id: 'Bagikan rutinitas skincare singkat untuk sebuah brand lokal. Fee dibicarakan di luar Tali.',
      en: 'Share a short skincare routine for a local brand. The fee is agreed outside Tali.',
    },
    brand: 'Nila Lab',
    deadline: '2026-12-31',
    compensation: { id: 'Fee mengikuti kesepakatan, mulai dari Rp 500.000', en: 'Fee by agreement, from Rp 500,000' },
    criteria: { niches: ['beauty'], platforms: ['instagram', 'tiktok'], tiers: ['nano', 'micro'], genders: [], countries: ['ID'] },
    sheetId: null,
    sheetUrl: null,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
    form: [
      field({ id: 'f_name', type: 'short_text', label: { id: 'Nama', en: 'Name' }, required: true }),
      field({ id: 'f_why', type: 'long_text', label: { id: 'Kenapa kamu cocok?', en: 'Why are you a fit?' }, help: { id: 'Dua kalimat cukup.', en: 'Two sentences is enough.' }, required: false }),
      field({
        id: 'f_format', type: 'single_choice', label: { id: 'Format', en: 'Format' }, required: false,
        options: [
          { value: 'reel', label: { id: 'Reel', en: 'Reel' } },
          { value: 'photo', label: { id: 'Foto', en: 'Photo' } },
        ],
      }),
      field({
        id: 'f_extra', type: 'multiple_choice', label: { id: 'Tambahan', en: 'Extras' }, required: false,
        options: [
          { value: 'story', label: { id: 'Story', en: 'Story' } },
          { value: 'live', label: { id: 'Live', en: 'Live' } },
        ],
      }),
      field({
        id: 'f_lang', type: 'dropdown', label: { id: 'Bahasa konten', en: 'Content language' }, required: false,
        options: [
          { value: 'id', label: { id: 'Indonesia', en: 'Indonesian' } },
          { value: 'en', label: { id: 'Inggris', en: 'English' } },
        ],
      }),
      field({ id: 'f_rate', type: 'number', label: { id: 'Perkiraan fee', en: 'Estimated fee' }, help: { id: 'Angka saja.', en: 'Digits only.' }, required: false }),
      field({ id: 'f_ig', type: 'url', label: { id: 'Akun Instagram', en: 'Instagram account' }, help: { id: 'Tautan atau @nama.', en: 'A link or @handle.' }, required: false }),
      field({ id: 'f_email', type: 'email', label: { id: 'Email', en: 'Email' }, required: true }),
      field({ id: 'f_phone', type: 'phone', label: { id: 'WhatsApp', en: 'WhatsApp' }, help: { id: 'Dengan kode negara.', en: 'Include the country code.' }, required: false }),
      field({ id: 'f_file', type: 'file', label: { id: 'Contoh konten', en: 'Sample content' }, help: { id: 'Maks. 5 MB.', en: 'Max 5 MB.' }, required: true }),
    ],
  };
}

function seed(): State {
  const now = '2026-12-01T00:00:00.000Z';
  const base = {
    confirmTokenHash: null,
    confirmExpiresAt: null,
    editCodeHash: null,
    editCodeExpiresAt: null,
    editAttempts: 0,
    editTokenHash: null,
    editTokenExpiresAt: null,
    consentAt: now,
    unsubscribedAt: null,
    region: '',
  };
  return {
    jobs: [
      seedJob(),
      {
        id: SEEDED_DRAFT_ID,
        slug: 'draf-baru',
        status: 'draft',
        title: { id: 'Draf lowongan', en: 'Draft job' },
        description: { id: '', en: '' },
        brand: 'Tali',
        deadline: null,
        compensation: { id: '', en: '' },
        form: [field({ id: 'f_draft', type: 'short_text', label: { id: 'Nama', en: 'Name' }, required: true })],
        criteria: emptyCriteria(),
        sheetId: null,
        sheetUrl: null,
        publishedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    responses: [],
    subscribers: [
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000a1',
        email: 'rani@example.com',
        country: 'ID',
        niches: ['beauty'],
        platforms: [{ platform: 'instagram', username: 'rani' }],
        tier: 'nano',
        gender: 'female',
        locale: 'id',
        confirmedAt: now,
      },
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000a2',
        email: 'alex@example.com',
        country: 'US',
        niches: ['gaming'],
        platforms: [{ platform: 'youtube', username: 'alex' }],
        tier: 'macro',
        gender: 'male',
        locale: 'en',
        confirmedAt: now,
      },
    ],
    notifications: [],
    adminCodes: new Map(),
    botKeys: [],
    audit: [],
  };
}

const memoryGlobal = globalThis as typeof globalThis & { __taliMemory?: State };

function loadState(): State {
  if (!memoryGlobal.__taliMemory) memoryGlobal.__taliMemory = seed();
  return memoryGlobal.__taliMemory;
}

let state: State = loadState();

export function resetMemory() {
  state = seed();
  memoryGlobal.__taliMemory = state;
}

function asPublic(job: Job, now: Date): PublicJob | null {
  if (job.status !== 'published') return null;
  return {
    id: job.id,
    slug: job.slug,
    title: job.title,
    description: job.description,
    brand: job.brand,
    deadline: job.deadline,
    compensation: job.compensation,
    form: job.form,
    accepting: deadlineOpen(job.deadline, now),
  };
}

function applyProfile(row: SecretSubscriber, input: SubscriberInput, now: Date) {
  row.country = input.country;
  row.region = input.region;
  row.niches = [...input.niches];
  row.platforms = input.platforms.map((p) => ({ ...p }));
  row.tier = input.tier;
  row.gender = input.gender;
  row.locale = input.locale;
  row.consentAt = row.consentAt || now.toISOString();
}

export const memoryStore: Store = {
  async listPublicJobs() {
    const now = new Date();
    return state.jobs.map((job) => asPublic(job, now)).filter((job): job is PublicJob => !!job && job.accepting).map((job) => clone(job));
  },
  async getPublicJob(slug) {
    const job = state.jobs.find((item) => item.slug === slug);
    if (!job) return null;
    const pub = asPublic(job, new Date());
    return pub ? clone(pub) : null;
  },
  async listJobs() {
    return state.jobs.map((job) => clone(job)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async getJob(id) {
    const job = state.jobs.find((item) => item.id === id);
    return job ? clone(job) : null;
  },
  async saveJob(input: JobInput) {
    const now = new Date().toISOString();
    if (input.id) {
      const job = state.jobs.find((item) => item.id === input.id);
      if (!job) throw new Error('not_found');
      job.title = input.title;
      job.description = input.description;
      job.brand = input.brand;
      job.deadline = input.deadline;
      job.compensation = input.compensation;
      job.form = input.form;
      job.criteria = input.criteria;
      job.updatedAt = now;
      return clone(job);
    }
    let slug = slugify(input.title.id || input.title.en || input.brand);
    while (state.jobs.some((job) => job.slug === slug)) slug = slugify(input.title.id || input.brand);
    const job: Job = {
      id: randomUUID(),
      slug,
      status: 'draft',
      title: input.title,
      description: input.description,
      brand: input.brand,
      deadline: input.deadline,
      compensation: input.compensation,
      form: input.form,
      criteria: input.criteria,
      sheetId: null,
      sheetUrl: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.jobs.push(job);
    return clone(job);
  },
  async setJobStatus(id, status: JobStatus) {
    const job = state.jobs.find((item) => item.id === id);
    if (!job) throw new Error('not_found');
    job.status = status;
    job.updatedAt = new Date().toISOString();
    if (status === 'published' && !job.publishedAt) job.publishedAt = job.updatedAt;
    return clone(job);
  },
  async setJobSheet(id, sheetId, sheetUrl) {
    const job = state.jobs.find((item) => item.id === id);
    if (!job) throw new Error('not_found');
    job.sheetId = sheetId;
    job.sheetUrl = sheetUrl;
    job.updatedAt = new Date().toISOString();
  },
  async insertResponse(input: ResponseInput) {
    const job = state.jobs.find((item) => item.id === input.jobId);
    if (!job || job.status !== 'published') throw new Error('job_not_open');
    if (!deadlineOpen(job.deadline)) throw new Error('job_closed');
    const row: ResponseRow = {
      id: randomUUID(),
      jobId: input.jobId,
      answers: input.answers,
      fileLinks: input.fileLinks,
      locale: input.locale || 'id',
      sheetStatus: 'pending',
      sheetError: null,
      sheetAttempts: 0,
      createdAt: new Date().toISOString(),
    };
    state.responses.push(row);
    return clone(row);
  },
  async listResponses(jobId) {
    return state.responses.filter((row) => row.jobId === jobId).map((row) => clone(row)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async claimSheetWrites(limit, now = new Date()) {
    const cutoff = now.getTime() - 60_000;
    const picked = state.responses
      .filter((row) => row.sheetAttempts < SHEET_ATTEMPT_LIMIT && (row.sheetStatus === 'failed' || (row.sheetStatus === 'pending' && new Date(row.createdAt).getTime() < cutoff)))
      .slice(0, limit);
    for (const row of picked) row.sheetAttempts += 1;
    return picked.map((row) => clone(row));
  },
  async markSheet(id, status: SheetStatus, error) {
    const row = state.responses.find((item) => item.id === id);
    if (!row) return;
    row.sheetStatus = status;
    row.sheetError = error;
    if (row.sheetAttempts === 0) row.sheetAttempts = 1;
  },
  async saveFile(jobId, filename) {
    return `memory://${jobId}/${randomUUID()}-${filename}`;
  },
  async subscribe(input: SubscriberInput, now = new Date()): Promise<SubscribeResult> {
    let row = state.subscribers.find((item) => item.email === input.email);
    if (row?.confirmedAt && !row.unsubscribedAt) return { kind: 'already', subscriber: toPublic(row) };
    if (!row) {
      row = {
        id: randomUUID(),
        email: input.email,
        country: input.country,
        region: input.region,
        niches: [],
        platforms: [],
        tier: input.tier,
        gender: input.gender,
        locale: input.locale,
        consentAt: now.toISOString(),
        confirmedAt: null,
        unsubscribedAt: null,
        confirmTokenHash: null,
        confirmExpiresAt: null,
        editCodeHash: null,
        editCodeExpiresAt: null,
        editAttempts: 0,
        editTokenHash: null,
        editTokenExpiresAt: null,
      };
      state.subscribers.push(row);
    }
    applyProfile(row, input, now);
    row.confirmedAt = null;
    const confirmToken = randomToken();
    row.confirmTokenHash = hashToken(confirmToken);
    row.confirmExpiresAt = new Date(now.getTime() + CONFIRM_TTL_MS).toISOString();
    return { kind: 'pending', subscriber: toPublic(row), confirmToken };
  },
  async confirmSubscriber(token, now = new Date()) {
    const hash = hashToken(token);
    const row = state.subscribers.find((item) => item.confirmTokenHash && hashesEqual(item.confirmTokenHash, hash));
    if (!row || !row.confirmExpiresAt) return 'invalid';
    if (new Date(row.confirmExpiresAt).getTime() < now.getTime()) return 'expired';
    row.confirmedAt = now.toISOString();
    row.unsubscribedAt = null;
    row.confirmTokenHash = null;
    row.confirmExpiresAt = null;
    return 'ok';
  },
  async issueEditCode(email, code, now = new Date()) {
    const row = state.subscribers.find((item) => item.email === email);
    if (!row) return null;
    if (row.editCodeExpiresAt && new Date(row.editCodeExpiresAt).getTime() > now.getTime() + 14 * 60 * 1000) {
      return { subscriber: toPublic(row), sent: false };
    }
    row.editCodeHash = hashToken(code);
    row.editCodeExpiresAt = new Date(now.getTime() + EDIT_CODE_TTL_MS).toISOString();
    row.editAttempts = 0;
    return { subscriber: toPublic(row), sent: true };
  },
  async verifyEditCode(email, code, now = new Date()): Promise<CodeCheck> {
    const row = state.subscribers.find((item) => item.email === email);
    if (!row || !row.editCodeHash || !row.editCodeExpiresAt) return { ok: false, error: 'invalid_code' };
    if (row.editAttempts >= MAX_CODE_ATTEMPTS) return { ok: false, error: 'too_many_attempts' };
    if (new Date(row.editCodeExpiresAt).getTime() < now.getTime()) return { ok: false, error: 'code_expired' };
    if (!hashesEqual(row.editCodeHash, hashToken(code))) {
      row.editAttempts += 1;
      return { ok: false, error: 'invalid_code' };
    }
    const token = randomToken();
    row.editTokenHash = hashToken(token);
    row.editTokenExpiresAt = new Date(now.getTime() + EDIT_TOKEN_TTL_MS).toISOString();
    row.editCodeHash = null;
    row.editAttempts = 0;
    return { ok: true, token, subscriber: toPublic(row) };
  },
  async subscriberByEditToken(token, now = new Date()) {
    const hash = hashToken(token);
    const row = state.subscribers.find((item) => item.editTokenHash && hashesEqual(item.editTokenHash, hash));
    if (!row || !row.editTokenExpiresAt || new Date(row.editTokenExpiresAt).getTime() < now.getTime()) return null;
    return toPublic(row);
  },
  async updateSubscriber(token, input, now = new Date()) {
    const hash = hashToken(token);
    const row = state.subscribers.find((item) => item.editTokenHash && hashesEqual(item.editTokenHash, hash));
    if (!row || !row.editTokenExpiresAt || new Date(row.editTokenExpiresAt).getTime() < now.getTime()) return null;
    applyProfile(row, input, now);
    return toPublic(row);
  },
  async unsubscribe(id) {
    const row = state.subscribers.find((item) => item.id === id);
    if (!row) return false;
    row.unsubscribedAt = new Date().toISOString();
    row.confirmedAt = null;
    return true;
  },
  async getSubscriber(id) {
    const row = state.subscribers.find((item) => item.id === id);
    return row ? toPublic(row) : null;
  },
  async listSubscribers() {
    return state.subscribers.map(toPublic).sort((a, b) => a.email.localeCompare(b.email));
  },
  async listMatchable() {
    return state.subscribers.filter((row) => row.confirmedAt && !row.unsubscribedAt).map(toPublic);
  },
  async enqueue(jobId, subscriberIds) {
    let added = 0;
    for (const subscriberId of subscriberIds) {
      const exists = state.notifications.some((row) => row.jobId === jobId && row.subscriberId === subscriberId && row.channel === 'email');
      if (exists) continue;
      state.notifications.push({
        id: randomUUID(),
        jobId,
        subscriberId,
        channel: 'email',
        status: 'pending',
        attempts: 0,
        lastError: null,
        createdAt: new Date().toISOString(),
        sentAt: null,
        claimedAt: null,
      });
      added += 1;
    }
    return added;
  },
  async claimNotifications(limit, now = new Date()) {
    const reclaimBefore = now.getTime() - 10 * 60 * 1000;
    const picked = state.notifications.filter((row) => {
      if (row.channel !== 'email' || row.attempts >= EMAIL_ATTEMPT_LIMIT) return false;
      if (row.status === 'pending' || row.status === 'failed') return true;
      if (row.status === 'sending' && row.claimedAt) return new Date(row.claimedAt).getTime() < reclaimBefore;
      return false;
    }).slice(0, limit);
    for (const row of picked) {
      row.status = 'sending';
      row.attempts += 1;
      row.claimedAt = now.toISOString();
    }
    return picked.map((row) => clone(row));
  },
  async markNotification(id, status: NotifyStatus, error) {
    const row = state.notifications.find((item) => item.id === id);
    if (!row) return;
    row.status = status;
    row.lastError = error;
    if (status === 'sent') row.sentAt = new Date().toISOString();
  },
  async saveAdminCode(email, codeHash, expiresAt, now = new Date()) {
    const key = email.toLowerCase();
    const existing = state.adminCodes.get(key);
    if (existing && new Date(existing.expiresAt).getTime() > now.getTime() + 9 * 60 * 1000) return 'kept';
    state.adminCodes.set(key, { codeHash, expiresAt, attempts: 0 });
    return 'saved';
  },
  async adminCode(email) {
    const row = state.adminCodes.get(email.toLowerCase());
    return row ? { ...row } : null;
  },
  async bumpAdminAttempt(email) {
    const row = state.adminCodes.get(email.toLowerCase());
    if (!row) return 0;
    row.attempts += 1;
    return row.attempts;
  },
  async clearAdminCode(email) {
    state.adminCodes.delete(email.toLowerCase());
  },
  async deleteJob(id) {
    const before = state.jobs.length;
    state.jobs = state.jobs.filter((job) => job.id !== id);
    if (state.jobs.length === before) return false;
    state.responses = state.responses.filter((row) => row.jobId !== id);
    state.notifications = state.notifications.filter((row) => row.jobId !== id);
    return true;
  },
  async stats() {
    const countJobs = (status: Job['status']) => state.jobs.filter((job) => job.status === status).length;
    const countNotes = (status: NotificationRow['status']) => state.notifications.filter((row) => row.status === status).length;
    return {
      jobs: { draft: countJobs('draft'), published: countJobs('published'), closed: countJobs('closed') },
      subscribers: {
        confirmed: state.subscribers.filter((row) => row.confirmedAt && !row.unsubscribedAt).length,
        pending: state.subscribers.filter((row) => !row.confirmedAt && !row.unsubscribedAt).length,
        unsubscribed: state.subscribers.filter((row) => row.unsubscribedAt).length,
      },
      responses: state.responses.length,
      notifications: {
        pending: countNotes('pending'),
        sending: countNotes('sending'),
        sent: countNotes('sent'),
        failed: countNotes('failed'),
        skipped: countNotes('skipped'),
      },
    } satisfies AppStats;
  },
  async createBotKey(input) {
    const row: StoredBotKey = {
      id: randomUUID(),
      name: input.name,
      keyHash: input.keyHash,
      prefix: input.prefix,
      scopes: input.scopes,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
    };
    state.botKeys.push(row);
    return publicKey(row);
  },
  async listBotKeys() {
    return state.botKeys.map(publicKey).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async findBotKeyByHash(keyHash) {
    const row = state.botKeys.find((item) => item.keyHash === keyHash);
    return row ? publicKey(row) : null;
  },
  async touchBotKey(id, at = new Date()) {
    const row = state.botKeys.find((item) => item.id === id);
    if (row) row.lastUsedAt = at.toISOString();
  },
  async revokeBotKey(id, at = new Date()) {
    const row = state.botKeys.find((item) => item.id === id);
    if (!row || row.revokedAt) return false;
    row.revokedAt = at.toISOString();
    return true;
  },
  async appendAudit(event: AuditInput) {
    state.audit.push({
      id: randomUUID(),
      botKeyId: event.botKeyId,
      botName: event.botName,
      action: event.action,
      target: event.target,
      ok: event.ok,
      detail: event.detail ?? {},
      createdAt: new Date().toISOString(),
    });
  },
  async listAudit(limit = 100) {
    return state.audit.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  },
};

function publicKey(row: StoredBotKey): BotKeyPublic {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    scopes: row.scopes,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
  };
}
