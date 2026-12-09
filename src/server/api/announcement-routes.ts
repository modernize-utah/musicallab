import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { createAnnouncementService, Audience } from "@/server/productions/announcement-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };
type Announcements = ReturnType<typeof createAnnouncementService>;

const audience = z.object({
  positions: z.array(z.string()).optional(),
  castId: z.string().optional(),
  characterId: z.string().optional(),
  sceneId: z.string().optional(),
  songId: z.string().optional(),
  relationship: z.object({ kind: z.enum(["guardians_of", "siblings_of"]), userId: z.string() }).optional(),
}).strict();

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

export function registerAnnouncementRoutes(app: Hono<Env>, announcements: Announcements) {
  app.post("/productions/:licenseId/announcements", async (c) => {
    const parsed = z.object({ body: z.string(), audience }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const result = await announcements.send(c.get("actor"), c.req.param("licenseId"), parsed.data as { body: string; audience: Audience });
      return result ? c.json(result, 201) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/me/notices", async (c) => {
    try {
      return c.json({ notices: await announcements.listMine(c.get("actor")) });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/me/notices/:id/read", async (c) => {
    try {
      const read = await announcements.markRead(c.get("actor"), c.req.param("id"));
      return read ? c.json({ read: true }) : c.json({ error: "Notice was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/productions/:licenseId/reminder", async (c) => {
    const parsed = z.object({ remindMinutes: z.number().int().nullable() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const reminder = await announcements.setReminder(c.get("actor"), c.req.param("licenseId"), parsed.data.remindMinutes);
      return reminder ? c.json(reminder) : c.json({ error: "Production was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/internal/reminders", async (c) => {
    try {
      return c.json(await announcements.runReminders(c.get("actor")));
    } catch (error) {
      return caught(error);
    }
  });
}
