import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authenticateBot } from '@/lib/bot/auth';
import { generateBotSecret } from '@/lib/bot/keys';
import { withBot } from '@/lib/bot/http';
import { createJobOp, deleteJobOp, listSubscribersOp, previewNotifyOp, publishJobOp, sendNotifyOp } from '@/lib/bot/ops';
import { allowBotRequest, BOT_RATE_LIMIT, resetBotRateLimit } from '@/lib/bot/rate-limit';
import { MCP_TOOLS } from '@/lib/mcp/server';
import { memoryStore, resetMemory, SEEDED_DRAFT_ID, SEEDED_JOB_ID } from '@/lib/store/memory';
import type { BotKeyPublic } from '@/lib/store/types';

const validJob = {
  title: { id: 'Ulasan baru', en: 'New review' },
  description: { id: 'Deskripsi', en: 'Description' },
  brand: 'Nila',
  deadline: null,
  compensation: { id: '', en: '' },
  form: [{
    id: 'f_name',
    type: 'short_text',
    label: { id: 'Nama', en: 'Name' },
    required: true,
  }],
  criteria: { niches: ['beauty'], platforms: ['instagram'], tiers: ['nano'], genders: [], countries: ['ID'] },
};

async function issue(scopes: Array<'read' | 'write' | 'notify'>): Promise<{ secret: string; key: BotKeyPublic }> {
  const generated = generateBotSecret();
  const key = await memoryStore.createBotKey({ name: 'Grok', keyHash: generated.keyHash, prefix: generated.prefix, scopes });
  return { secret: generated.secret, key };
}

function request(secret?: string, body?: unknown, method = 'POST') {
  return new Request('http://127.0.0.1/api/admin/jobs', {
    method,
    headers: {
      'content-type': 'application/json',
      ...(secret ? { authorization: `Bearer ${secret}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  process.env.DATA_DRIVER = 'memory';
  process.env.SESSION_SECRET = 'bot-test-session-secret';
  resetMemory();
  resetBotRateLimit();
});

afterEach(() => {
  delete process.env.DATA_DRIVER;
});

describe('bot auth', () => {
  it('rejects a missing, unknown, or revoked key', async () => {
    const missing = await authenticateBot(request(), 'read');
    expect(missing.ok).toBe(false);
    const unknown = await authenticateBot(request('tali_nope'), 'read');
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.status).toBe(401);
    const { secret, key } = await issue(['read']);
    expect((await authenticateBot(request(secret), 'read')).ok).toBe(true);
    await memoryStore.revokeBotKey(key.id);
    const revoked = await authenticateBot(request(secret), 'read');
    expect(revoked.ok).toBe(false);
    if (!revoked.ok) expect(revoked.status).toBe(401);
  });

  it('enforces scopes and records the denial', async () => {
    const { secret } = await issue(['read']);
    const response = await withBot(request(secret, validJob), 'write', () => createJobOp(validJob));
    expect(response.status).toBe(403);
    const audit = await memoryStore.listAudit();
    expect(audit[0]).toMatchObject({ action: 'forbidden', ok: false });
  });

  it('rate limits a key', () => {
    for (let i = 0; i < BOT_RATE_LIMIT; i++) expect(allowBotRequest('key')).toBe(true);
    expect(allowBotRequest('key')).toBe(false);
  });
});

describe('bot tools', () => {
  it('rejects an invalid form and accepts a valid one', async () => {
    const broken = await createJobOp({ ...validJob, form: [{ id: 'f_pick', type: 'single_choice', label: { id: 'Pilih', en: 'Pick' }, options: [{ value: 'a', label: { id: 'A', en: 'A' } }] }] });
    expect(broken.status).toBe(400);
    expect(broken.body).toMatchObject({ error: 'field_options_required' });

    const created = await createJobOp(validJob);
    expect(created.status).toBe(201);
    const job = (created.body as { job: { id: string; status: string } }).job;
    expect(job.status).toBe('draft');
  });

  it('publishes and notifies idempotently, and hides email addresses', async () => {
    const first = await publishJobOp(SEEDED_JOB_ID, false);
    expect(first.body).toMatchObject({ ok: true, already: true, queued: 1, sent: 1 });
    const second = await publishJobOp(SEEDED_JOB_ID, false);
    expect(second.body).toMatchObject({ ok: true, already: true, queued: 0, sent: 0 });

    const preview = await previewNotifyOp(SEEDED_JOB_ID);
    const matches = (preview.body as { matches: Record<string, unknown>[] }).matches;
    expect(matches).toHaveLength(1);
    expect(matches[0]).not.toHaveProperty('email');
    expect(matches[0]).toMatchObject({ platforms: [{ platform: 'instagram', username: 'rani' }] });

    expect((await sendNotifyOp(SEEDED_JOB_ID, false)).status).toBe(400);
    expect((await sendNotifyOp(SEEDED_JOB_ID, true)).body).toMatchObject({ queued: 0 });

    const found = await listSubscribersOp({ q: 'rani' });
    const subscribers = (found.body as { subscribers: Record<string, unknown>[] }).subscribers;
    expect(subscribers[0]).not.toHaveProperty('email');
    expect(JSON.stringify(found.body)).not.toContain('rani@example.com');
  });

  it('requires confirm before deleting', async () => {
    expect((await deleteJobOp(SEEDED_DRAFT_ID, false)).body).toMatchObject({ error: 'confirm_required' });
    expect(await memoryStore.getJob(SEEDED_DRAFT_ID)).not.toBeNull();
    expect((await deleteJobOp(SEEDED_DRAFT_ID, true)).status).toBe(200);
    expect(await memoryStore.getJob(SEEDED_DRAFT_ID)).toBeNull();
  });

  it('exposes the MCP tool names', () => {
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual([
      'list_jobs', 'get_job', 'create_job', 'update_job', 'publish_job', 'close_job',
      'delete_job', 'list_responses', 'preview_notifications', 'send_notifications',
      'list_subscribers', 'stats',
    ]);
    expect(MCP_TOOLS.find((tool) => tool.name === 'send_notifications')?.scope).toBe('notify');
    expect(MCP_TOOLS.find((tool) => tool.name === 'delete_job')?.description).toContain('confirm');
  });
});
