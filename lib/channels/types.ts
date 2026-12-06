import type { EmailMessage } from '@/lib/email/template';

/**
 * Outbound notifications. Email is live. WhatsApp is a Phase 2 channel:
 * the queue already accepts channel = 'whatsapp', but nothing enqueues it yet.
 */
export type ChannelId = 'email' | 'whatsapp';

export interface OutboundChannel {
  id: ChannelId;
  enabled: boolean;
  send(message: EmailMessage): Promise<void>;
}
