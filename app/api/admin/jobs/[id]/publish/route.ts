import { withBot } from '@/lib/bot/http';
import { publishJobOp } from '@/lib/bot/ops';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({})) as { confirmAll?: boolean };
  return withBot(request, 'write', () => publishJobOp(id, body?.confirmAll === true));
}
