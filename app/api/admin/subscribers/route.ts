import { withBot } from '@/lib/bot/http';
import { listSubscribersOp } from '@/lib/bot/ops';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get('limit') ?? '');
  return withBot(request, 'read', () => listSubscribersOp({
    q: url.searchParams.get('q') ?? undefined,
    country: url.searchParams.get('country') ?? undefined,
    niche: url.searchParams.get('niche') ?? undefined,
    platform: url.searchParams.get('platform') ?? undefined,
    tier: url.searchParams.get('tier') ?? undefined,
    limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
  }));
}
