import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "@/lib/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const AUTH_TOKEN = process.env.AUTH_TOKEN;

async function handle(req: Request): Promise<Response> {
  // Bearer token auth
  if (AUTH_TOKEN) {
    const auth = req.headers.get("Authorization");
    if (auth !== `Bearer ${AUTH_TOKEN}`) {
      return new Response("Unauthorized", { status: 401 });
    }
  }

  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless — no sessions needed
  });

  await server.connect(transport);
  const response = await transport.handleRequest(req);
  await server.close();
  return response;
}

export { handle as GET, handle as POST, handle as DELETE };
