import { Hono } from "hono";
import { z } from "zod";
import type { ChatService } from "@/server/productions/chat-service";
import { type ApiEnv } from "@/server/api/hono-helpers";

export function registerChatRoutes(app: Hono<ApiEnv>, chat: ChatService) {
  app.put("/me/chat-opt-in", async (c) => {
    const parsed = z.object({ enabled: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    return c.json(await chat.setChatOptIn(c.get("actor"), parsed.data.enabled));
  });

  app.get("/productions/:licenseId/channels", async (c) => {
    const channels = await chat.listChannels(c.get("actor"), c.req.param("licenseId"));
    return channels ? c.json({ channels }) : c.json({ error: "Production was not found" }, 404);
  });

  app.post("/productions/:licenseId/channels", async (c) => {
    const parsed = z.object({ kind: z.enum(["group", "dm"]), name: z.string().optional(), memberIds: z.array(z.string()) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const channel = parsed.data.kind === "dm"
      ? await chat.openDm(c.get("actor"), c.req.param("licenseId"), parsed.data.memberIds[0] ?? "")
      : await chat.createGroup(c.get("actor"), c.req.param("licenseId"), { name: parsed.data.name ?? "", memberIds: parsed.data.memberIds });
    return channel ? c.json({ channel }, 201) : c.json({ error: "Production was not found" }, 404);
  });

  app.get("/channels/:channelId/messages", async (c) => {
    const messages = await chat.listMessages(c.get("actor"), c.req.param("channelId"));
    return messages ? c.json({ messages }) : c.json({ error: "Channel was not found" }, 404);
  });

  app.post("/channels/:channelId/messages", async (c) => {
    const parsed = z.object({ body: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const message = await chat.post(c.get("actor"), c.req.param("channelId"), parsed.data.body);
    return message ? c.json({ message }, 201) : c.json({ error: "Channel was not found" }, 404);
  });
}
