import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  closeJobOp,
  createJobOp,
  deleteJobOp,
  getJobOp,
  listJobsOp,
  listResponsesOp,
  listSubscribersOp,
  previewNotifyOp,
  publishJobOp,
  sendNotifyOp,
  statsOp,
  updateJobOp,
  runBotOp,
  type OpResult,
} from '@/lib/bot/ops';
import { jobWriteSchema } from '@/lib/job-schema';
import type { BotKeyPublic, BotScope } from '@/lib/store/types';

const jobFields = jobWriteSchema.shape;

function textResult(result: OpResult) {
  return {
    isError: result.status >= 400,
    content: [{ type: 'text' as const, text: JSON.stringify(result.body) }],
  };
}

/** Tool list kept here so tests can assert the connector surface without starting HTTP. */
export const MCP_TOOLS: { name: string; scope: BotScope; description: string }[] = [
  { name: 'list_jobs', scope: 'read', description: 'List every job, including drafts, with form JSON, target criteria, and the Google Sheet link.' },
  { name: 'get_job', scope: 'read', description: 'Read one job by id, including its form, criteria, status, and sheet link.' },
  { name: 'create_job', scope: 'write', description: 'Create a draft job. The body is validated with the same schema as the admin form. Choice fields need two options and both languages.' },
  { name: 'update_job', scope: 'write', description: 'Replace the editable fields of a job. Does not change published/closed by itself and does not send email.' },
  { name: 'publish_job', scope: 'write', description: 'Publish a job and email matching subscribers. Idempotent: people already queued are not emailed again. If every target dimension is empty, pass confirmAll true.' },
  { name: 'close_job', scope: 'write', description: 'Close a job so new applications stop. Idempotent if it is already closed.' },
  { name: 'delete_job', scope: 'write', description: 'Permanently delete a job and its stored applications. Requires confirm true.' },
  { name: 'list_responses', scope: 'read', description: 'List applications stored for a job, including file links and whether each row reached the sheet.' },
  { name: 'preview_notifications', scope: 'read', description: 'Show how many confirmed subscribers match a job, and a sample, without sending email. Email addresses are not included.' },
  { name: 'send_notifications', scope: 'notify', description: 'Email matching subscribers who have not already been queued for this job. Requires confirm true. Idempotent.' },
  { name: 'list_subscribers', scope: 'read', description: 'Search subscribers by username, country, niche, platform, or tier. Email addresses are not returned.' },
  { name: 'stats', scope: 'read', description: 'Counts of jobs, subscribers, applications, and notification states.' },
];

export function createMcpServer(key: BotKeyPublic) {
  const server = new McpServer({ name: 'tali', version: '1.0.0' });
  const bind = (name: string, scope: BotScope, inputSchema: Record<string, z.ZodType>, run: (args: Record<string, unknown>) => Promise<OpResult>) => {
    const description = MCP_TOOLS.find((tool) => tool.name === name)?.description ?? name;
    server.registerTool(name, { description, inputSchema }, async (args) => {
      const result = await runBotOp(key, scope, () => run(args as Record<string, unknown>));
      return textResult(result);
    });
  };

  bind('list_jobs', 'read', {}, () => listJobsOp());
  bind('get_job', 'read', { id: z.string().describe('Job id') }, (args) => getJobOp(String(args.id)));
  bind('create_job', 'write', jobFields, (args) => createJobOp(args));
  bind('update_job', 'write', { id: z.string().describe('Job id'), ...jobFields }, (args) => updateJobOp(String(args.id), args));
  bind('publish_job', 'write', {
    id: z.string().describe('Job id'),
    confirmAll: z.boolean().optional().describe('Required when the job targets every confirmed subscriber'),
  }, (args) => publishJobOp(String(args.id), args.confirmAll === true));
  bind('close_job', 'write', { id: z.string().describe('Job id') }, (args) => closeJobOp(String(args.id)));
  bind('delete_job', 'write', {
    id: z.string().describe('Job id'),
    confirm: z.boolean().describe('Must be true to delete'),
  }, (args) => deleteJobOp(String(args.id), args.confirm === true));
  bind('list_responses', 'read', { id: z.string().describe('Job id') }, (args) => listResponsesOp(String(args.id)));
  bind('preview_notifications', 'read', { id: z.string().describe('Job id') }, (args) => previewNotifyOp(String(args.id)));
  bind('send_notifications', 'notify', {
    id: z.string().describe('Job id'),
    confirm: z.boolean().describe('Must be true to send email'),
  }, (args) => sendNotifyOp(String(args.id), args.confirm === true));
  bind('list_subscribers', 'read', {
    q: z.string().optional().describe('Matches username, country, niche, or tier. Not email.'),
    country: z.string().optional(),
    niche: z.string().optional(),
    platform: z.string().optional(),
    tier: z.string().optional(),
    limit: z.number().int().min(1).max(200).optional(),
  }, (args) => listSubscribersOp({
    q: typeof args.q === 'string' ? args.q : undefined,
    country: typeof args.country === 'string' ? args.country : undefined,
    niche: typeof args.niche === 'string' ? args.niche : undefined,
    platform: typeof args.platform === 'string' ? args.platform : undefined,
    tier: typeof args.tier === 'string' ? args.tier : undefined,
    limit: typeof args.limit === 'number' ? args.limit : undefined,
  }));
  bind('stats', 'read', {}, () => statsOp());
  return server;
}
