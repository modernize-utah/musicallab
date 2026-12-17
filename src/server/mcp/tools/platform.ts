import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import type { ServiceDeps } from "@/server/service-deps";

const noteInput = z.object({
  title: z.string(),
  body: z.string().default(""),
});

export function registerPlatformTools(server: McpServer, actor: Actor, { platform, notes }: ServiceDeps) {
  server.registerTool(
    "platform_me",
    {
      title: "Platform membership",
      description: "Read the credential's platform role and tenant kind. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const me = await platform.me(actor);
      return toolResult(me);
    },
  );

  server.registerTool(
    "platform_grant_staff",
    {
      title: "Grant platform staff",
      description: "Grant the staff role on Musical Lab. Takes a user id. Does not accept a tenant id.",
      inputSchema: z.object({ userId: z.string() }),
    },
    async ({ userId }) => {
      const granted = await platform.grantStaff(actor, userId);
      return toolResult(granted);
    },
  );

  server.registerTool(
    "notes_list",
    {
      title: "List notes",
      description: "List notes for the authenticated tenant only. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const rows = await notes.list(actor);
      return toolResult({ notes: rows });
    },
  );

  server.registerTool(
    "notes_create",
    {
      title: "Create note",
      description: "Create a note in the authenticated tenant. Does not accept a tenant id.",
      inputSchema: noteInput,
    },
    async ({ title, body }) => {
      const note = await notes.create(actor, { title, body });
      return toolResult({ note });
    },
  );
}
