import type { NextApiRequest, NextApiResponse } from "next";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "@/lib/server";

export const config = {
  api: {
    bodyParser: false,
  },
};

const AUTH_TOKEN = process.env.AUTH_TOKEN;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Bearer token auth
  if (AUTH_TOKEN) {
    const auth = req.headers["authorization"];
    if (auth !== `Bearer ${AUTH_TOKEN}`) {
      res.status(401).end("Unauthorized");
      return;
    }
  }

  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
  await server.close();
}
