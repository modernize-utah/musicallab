import { createMcpHandler } from "@modelcontextprotocol/server";
import { authenticateProduction, getServiceDeps } from "@/server/composition";
import { createMcpServer } from "@/server/mcp/create-mcp-server";

async function handle(request: Request) {
  const actor = await authenticateProduction(request);
  if (actor === "unavailable") {
    return Response.json({ error: "database is not configured" }, { status: 503 });
  }
  if (!actor) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL;
  const handler = createMcpHandler(() => createMcpServer(actor, getServiceDeps(), { appUrl }));
  return handler.fetch(request, {
    authInfo: {
      token: "verified",
      clientId: actor.userId ?? actor.tenantId ?? "api-key",
      scopes: ["musical-lab:read", "musical-lab:write"],
      extra: { tenantId: actor.tenantId, method: actor.method },
    },
  });
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
