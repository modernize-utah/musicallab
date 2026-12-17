import { McpServer } from "@modelcontextprotocol/server";
import type { Actor } from "@/server/auth/actor";
import { registerCommunicationTools } from "@/server/mcp/tools/communications";
import { registerLabProjectTools } from "@/server/mcp/tools/lab-projects";
import { registerMaterialTools } from "@/server/mcp/tools/materials";
import { registerPitchTools } from "@/server/mcp/tools/pitches";
import { registerPlanningTools } from "@/server/mcp/tools/planning";
import { registerPlatformTools } from "@/server/mcp/tools/platform";
import { registerProductionTools } from "@/server/mcp/tools/productions";
import { registerScriptTools } from "@/server/mcp/tools/script";
import { registerTicketTools } from "@/server/mcp/tools/tickets";
import type { ServiceDeps } from "@/server/service-deps";

export type McpServerOptions = {
  /** Origin used to build payment return URLs. */
  appUrl?: string;
};

export function createMcpServer(actor: Actor, deps: ServiceDeps, options: McpServerOptions = {}) {
  const server = new McpServer({ name: "musical-lab", version: "0.1.0" });
  const appUrl = options.appUrl || "http://127.0.0.1:3000";

  registerPlatformTools(server, actor, deps);
  registerPitchTools(server, actor, deps);
  registerLabProjectTools(server, actor, deps);
  registerScriptTools(server, actor, deps);
  registerPlanningTools(server, actor, deps);
  registerMaterialTools(server, actor, deps);
  registerProductionTools(server, actor, deps);
  registerCommunicationTools(server, actor, deps);
  registerTicketTools(server, actor, deps, { appUrl });

  return server;
}
