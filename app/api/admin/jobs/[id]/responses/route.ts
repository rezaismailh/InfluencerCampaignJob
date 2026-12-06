import { withBot } from '@/lib/bot/http';
import { listResponsesOp } from '@/lib/bot/ops';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withBot(request, 'read', () => listResponsesOp(id));
}
