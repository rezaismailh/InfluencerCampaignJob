import { getStore } from '@/lib/store';
import type { BotScope } from '@/lib/store/types';
import { authenticateBot } from './auth';
import { runBotOp, type OpResult } from './ops';

export async function withBot(request: Request, scope: BotScope, op: () => Promise<OpResult>): Promise<Response> {
  const auth = await authenticateBot(request, scope);
  if (!auth.ok) {
    if (auth.key) {
      await getStore().appendAudit({
        botKeyId: auth.key.id,
        botName: auth.key.name,
        action: auth.error,
        target: scope,
        ok: false,
        detail: { status: auth.status },
      });
    }
    return Response.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const result = await runBotOp(auth.key, scope, op);
  return Response.json(result.body, { status: result.status });
}
