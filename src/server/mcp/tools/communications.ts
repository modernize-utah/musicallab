import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import type { ServiceDeps } from "@/server/service-deps";
import { announcementFields } from "@/server/productions/schemas";

export function registerCommunicationTools(server: McpServer, actor: Actor, { announcements, chat }: ServiceDeps) {
  server.registerTool(
    "production_announce",
    {
      title: "Send a production announcement",
      description: "Send an announcement to a structured audience on a production. Does not accept a tenant id.",
      inputSchema: z.object({
        licenseId: z.string(),
        ...announcementFields,
      }),
    },
    async ({ licenseId, body, audience }) => {
      const result = await announcements.send(actor, licenseId, { body, audience });
      return toolResult({ result });
    },
  );

  server.registerTool(
    "notices_list",
    {
      title: "List my notices",
      description: "List the caller's in-app production notices. Does not accept a tenant id.",
      inputSchema: z.object({}),
    },
    async () => {
      const notices = await announcements.listMine(actor);
      return toolResult({ notices });
    },
  );

  server.registerTool(
    "chat_open_dm",
    {
      title: "Open a direct message",
      description: "Open a direct message with another production member who opted into chat. Does not accept a tenant id.",
      inputSchema: z.object({ licenseId: z.string(), userId: z.string() }),
    },
    async ({ licenseId, userId }) => {
      const channel = await chat.openDm(actor, licenseId, userId);
      return toolResult({ channel });
    },
  );

  server.registerTool(
    "chat_post",
    {
      title: "Post a chat message",
      description: "Post a text message to a channel the caller belongs to. Does not accept a tenant id.",
      inputSchema: z.object({ channelId: z.string(), body: z.string() }),
    },
    async ({ channelId, body }) => {
      const message = await chat.post(actor, channelId, body);
      return toolResult({ message });
    },
  );

  server.registerTool(
    "chat_list_messages",
    {
      title: "List chat messages",
      description: "List messages in a channel the caller belongs to. Does not accept a tenant id.",
      inputSchema: z.object({ channelId: z.string() }),
    },
    async ({ channelId }) => {
      const messages = await chat.listMessages(actor, channelId);
      return toolResult({ messages });
    },
  );
}
