import { withBot } from '@/lib/bot/http';
import { previewNotifyOp, sendNotifyOp } from '@/lib/bot/ops';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withBot(request, 'read', () => previewNotifyOp(id));
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({})) as { confirm?: boolean };
  return withBot(request, 'notify', () => sendNotifyOp(id, body?.confirm === true));
}
