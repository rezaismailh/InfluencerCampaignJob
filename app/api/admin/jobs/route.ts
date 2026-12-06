import { withBot } from '@/lib/bot/http';
import { createJobOp, listJobsOp } from '@/lib/bot/ops';

export async function GET(request: Request) {
  return withBot(request, 'read', listJobsOp);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  return withBot(request, 'write', () => createJobOp(body));
}
