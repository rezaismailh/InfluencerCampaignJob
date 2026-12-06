import { withBot } from '@/lib/bot/http';
import { deleteJobOp, getJobOp, updateJobOp } from '@/lib/bot/ops';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  return withBot(request, 'read', () => getJobOp(id));
}

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  return withBot(request, 'write', () => updateJobOp(id, body));
}

export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({})) as { confirm?: boolean };
  return withBot(request, 'write', () => deleteJobOp(id, body?.confirm === true));
}
