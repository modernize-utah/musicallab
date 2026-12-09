import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { createChatService } from "@/server/productions/chat-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };
type Chat = ReturnType<typeof createChatService>;

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

export function registerChatRoutes(app: Hono<Env>, chat: Chat) {
  app.put("/me/chat-opt-in", async (c) => {
    const parsed = z.object({ enabled: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      return c.json(await chat.setChatOptIn(c.get("actor"), parsed.data.enabled));
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/channels", async (c) => {
    try {
      const channels = await chat.listChannels(c.get("actor"), c.req.param("licenseId"));
      return channels ? c.json({ channels }) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/channels", async (c) => {
    const parsed = z.object({ kind: z.enum(["group", "dm"]), name: z.string().optional(), memberIds: z.array(z.string()) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const channel = parsed.data.kind === "dm"
        ? await chat.openDm(c.get("actor"), c.req.param("licenseId"), parsed.data.memberIds[0] ?? "")
        : await chat.createGroup(c.get("actor"), c.req.param("licenseId"), { name: parsed.data.name ?? "", memberIds: parsed.data.memberIds });
      return channel ? c.json({ channel }, 201) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/channels/:channelId/messages", async (c) => {
    try {
      const messages = await chat.listMessages(c.get("actor"), c.req.param("channelId"));
      return messages ? c.json({ messages }) : c.json({ error: "Channel was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/channels/:channelId/messages", async (c) => {
    const parsed = z.object({ body: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const message = await chat.post(c.get("actor"), c.req.param("channelId"), parsed.data.body);
      return message ? c.json({ message }, 201) : c.json({ error: "Channel was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });
}
