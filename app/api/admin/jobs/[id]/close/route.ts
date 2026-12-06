import { withBot } from '@/lib/bot/http';
import { closeJobOp } from '@/lib/bot/ops';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return withBot(request, 'write', () => closeJobOp(id));
}
