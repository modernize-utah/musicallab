import { McpServer } from "@modelcontextprotocol/server";
import type { Actor } from "@/server/auth/actor";
import { createMcpServer, type McpServerOptions } from "@/server/mcp/create-mcp-server";
import type { ServiceDeps } from "@/server/service-deps";
import { fakeServices } from "@/test/api";

type ToolConfig = { description?: string };
type ToolCallback = (args: Record<string, unknown>, ctx: unknown) => Promise<{ content: unknown[]; structuredContent?: unknown }>;
export type Registration = { name: string; config: ToolConfig; callback: ToolCallback };

/** Registers every MCP tool for `actor` and returns the registrations, so a test can call a tool directly. */
export function registerTools(actor: Actor, services: Partial<ServiceDeps> = {}, options?: McpServerOptions): Registration[] {
  const spy = jest.spyOn(McpServer.prototype, "registerTool");
  try {
    createMcpServer(actor, fakeServices(services), options);
    return (spy.mock.calls as unknown as [string, ToolConfig, ToolCallback][]).map(
      ([name, config, callback]): Registration => ({ name, config, callback }),
    );
  } finally {
    spy.mockRestore();
  }
}

export function findTool(registrations: Registration[], name: string): Registration {
  const found = registrations.find((registration) => registration.name === name);
  if (!found) throw new Error(`${name} was not registered`);
  return found;
}

/** Registers the tools for `actor` and calls one of them. */
export async function callTool(actor: Actor, services: Partial<ServiceDeps>, name: string, args: Record<string, unknown> = {}) {
  return findTool(registerTools(actor, services), name).callback(args, {});
}
