import type { SubscriberInput } from '@/lib/form';
import type {
  FileLink,
  Job,
  JobCriteria,
  JobStatus,
  Localized,
  NotificationRow,
  NotifyStatus,
  PublicJob,
  ResponseRow,
  SheetStatus,
  Subscriber,
  FormField,
} from '@/lib/types';

export type JobInput = {
  id?: string;
  title: Localized;
  description: Localized;
  brand: string;
  deadline: string | null;
  compensation: Localized;
  form: FormField[];
  criteria: JobCriteria;
};

export type ResponseInput = {
  jobId: string;
  answers: Record<string, string | string[]>;
  fileLinks: FileLink[];
  locale: string;
};

export type AdminCode = { codeHash: string; expiresAt: string; attempts: number };

export type CodeCheck =
  | { ok: true; token: string; subscriber: Subscriber }
  | { ok: false; error: 'invalid_code' | 'code_expired' | 'too_many_attempts' };

export type SubscribeResult =
  | { kind: 'already'; subscriber: Subscriber }
  | { kind: 'pending'; subscriber: Subscriber; confirmToken: string };

export const BOT_SCOPES = ['read', 'write', 'notify'] as const;
export type BotScope = (typeof BOT_SCOPES)[number];

export type BotKeyPublic = {
  id: string;
  name: string;
  prefix: string;
  scopes: BotScope[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export type AuditEvent = {
  id: string;
  botKeyId: string | null;
  botName: string;
  action: string;
  target: string | null;
  ok: boolean;
  detail: Record<string, unknown>;
  createdAt: string;
};

export type AuditInput = {
  botKeyId: string | null;
  botName: string;
  action: string;
  target: string | null;
  ok: boolean;
  detail?: Record<string, unknown>;
};

export type AppStats = {
  jobs: { draft: number; published: number; closed: number };
  subscribers: { confirmed: number; pending: number; unsubscribed: number };
  responses: number;
  notifications: { pending: number; sending: number; sent: number; failed: number; skipped: number };
};

export interface Store {
  listPublicJobs(): Promise<PublicJob[]>;
  getPublicJob(slug: string): Promise<PublicJob | null>;
  listJobs(): Promise<Job[]>;
  getJob(id: string): Promise<Job | null>;
  saveJob(input: JobInput): Promise<Job>;
  setJobStatus(id: string, status: JobStatus): Promise<Job>;
  setJobSheet(id: string, sheetId: string, sheetUrl: string): Promise<void>;
  insertResponse(input: ResponseInput): Promise<ResponseRow>;
  listResponses(jobId: string): Promise<ResponseRow[]>;
  claimSheetWrites(limit: number, now?: Date): Promise<ResponseRow[]>;
  markSheet(id: string, status: SheetStatus, error: string | null): Promise<void>;
  saveFile(jobId: string, filename: string, contentType: string, bytes: Uint8Array): Promise<string>;
  subscribe(input: SubscriberInput, now?: Date): Promise<SubscribeResult>;
  confirmSubscriber(token: string, now?: Date): Promise<'ok' | 'invalid' | 'expired'>;
  issueEditCode(email: string, code: string, now?: Date): Promise<{ subscriber: Subscriber; sent: boolean } | null>;
  verifyEditCode(email: string, code: string, now?: Date): Promise<CodeCheck>;
  subscriberByEditToken(token: string, now?: Date): Promise<Subscriber | null>;
  updateSubscriber(token: string, input: SubscriberInput, now?: Date): Promise<Subscriber | null>;
  unsubscribe(id: string): Promise<boolean>;
  getSubscriber(id: string): Promise<Subscriber | null>;
  listSubscribers(): Promise<Subscriber[]>;
  listMatchable(): Promise<Subscriber[]>;
  enqueue(jobId: string, subscriberIds: string[]): Promise<number>;
  claimNotifications(limit: number, now?: Date): Promise<NotificationRow[]>;
  markNotification(id: string, status: NotifyStatus, error: string | null): Promise<void>;
  saveAdminCode(email: string, codeHash: string, expiresAt: string, now?: Date): Promise<'saved' | 'kept'>;
  adminCode(email: string): Promise<AdminCode | null>;
  bumpAdminAttempt(email: string): Promise<number>;
  clearAdminCode(email: string): Promise<void>;
  deleteJob(id: string): Promise<boolean>;
  stats(): Promise<AppStats>;
  createBotKey(input: { name: string; keyHash: string; prefix: string; scopes: BotScope[] }): Promise<BotKeyPublic>;
  listBotKeys(): Promise<BotKeyPublic[]>;
  findBotKeyByHash(keyHash: string): Promise<BotKeyPublic | null>;
  touchBotKey(id: string, at?: Date): Promise<void>;
  revokeBotKey(id: string, at?: Date): Promise<boolean>;
  appendAudit(event: AuditInput): Promise<void>;
  listAudit(limit?: number): Promise<AuditEvent[]>;
}
