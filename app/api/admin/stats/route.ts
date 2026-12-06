import { withBot } from '@/lib/bot/http';
import { statsOp } from '@/lib/bot/ops';

export async function GET(request: Request) {
  return withBot(request, 'read', statsOp);
}
