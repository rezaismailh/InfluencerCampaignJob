import 'server-only';
import { env } from '@/lib/env';
import type { EmailMessage } from './template';

export type CapturedMail = EmailMessage & { at: string };

const mailboxGlobal = globalThis as typeof globalThis & { __taliMailbox?: CapturedMail[] };

function mailbox(): CapturedMail[] {
  if (!mailboxGlobal.__taliMailbox) mailboxGlobal.__taliMailbox = [];
  return mailboxGlobal.__taliMailbox;
}

export function captureMail(message: EmailMessage) {
  const box = mailbox();
  box.push({ ...message, at: new Date().toISOString() });
  if (box.length > 50) box.shift();
}

export function lastMail(to: string): CapturedMail | null {
  const box = mailbox();
  for (let i = box.length - 1; i >= 0; i--) {
    if (box[i].to.toLowerCase() === to.toLowerCase()) return box[i];
  }
  return null;
}

export function resetMailbox() {
  mailboxGlobal.__taliMailbox = [];
}

export class EmailNotConfigured extends Error {
  constructor() {
    super('email_not_configured');
  }
}

/** Resend is the transactional provider. In the memory driver, messages are kept for tests. */
export async function sendEmail(message: EmailMessage): Promise<void> {
  if (env('DATA_DRIVER') === 'memory') captureMail(message);
  const key = env('RESEND_API_KEY');
  const from = env('EMAIL_FROM');
  if (!key || !from) {
    if (env('DATA_DRIVER') === 'memory') return;
    throw new EmailNotConfigured();
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: message.unsubscribeUrl ? { 'List-Unsubscribe': `<${message.unsubscribeUrl}>` } : undefined,
    }),
  });
  if (!res.ok) throw new Error(`resend_${res.status}`);
}
