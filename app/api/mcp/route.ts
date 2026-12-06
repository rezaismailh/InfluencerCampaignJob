import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { authenticateBot } from '@/lib/bot/auth';
import { createMcpServer } from '@/lib/mcp/server';

async function handle(request: Request) {
  const auth = await authenticateBot(request, 'read');
  if (!auth.ok) return Response.json({ ok: false, error: auth.error }, { status: auth.status });
  const server = createMcpServer(auth.key);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
