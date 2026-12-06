/**
 * Phase 2: connect a creator's social account with the official OAuth products.
 * - TikTok Login Kit
 * - Instagram API, for creator and business accounts
 *
 * Not implemented. Do not add unofficial scrapers or session-cookie logins here.
 * A future route can live at /api/connect/[platform] and implement this interface.
 */
export type ConnectPlatform = 'tiktok' | 'instagram';

export interface SocialConnectProvider {
  platform: ConnectPlatform;
  isConfigured(): boolean;
}

export const socialConnect: SocialConnectProvider[] = [
  { platform: 'tiktok', isConfigured: () => false },
  { platform: 'instagram', isConfigured: () => false },
];
