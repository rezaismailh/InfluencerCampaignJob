import type { OutboundChannel } from './types';

/**
 * Phase 2: WhatsApp Cloud API (official business platform).
 * Do not scrape WhatsApp Web. When this is built, enqueue channel 'whatsapp'
 * from the same matcher that sends email, and implement send() against the Cloud API.
 * Expected env (not read today): WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID.
 */
export const whatsappChannel: OutboundChannel = {
  id: 'whatsapp',
  enabled: false,
  async send() {
    throw new Error('whatsapp_not_enabled');
  },
};
