import { Hono } from "hono";
import { z } from "zod";
import type { AnnouncementService } from "@/server/productions/announcement-service";
import { type ApiEnv } from "@/server/api/hono-helpers";
import { announcementSend } from "@/server/productions/schemas";

export function registerAnnouncementRoutes(app: Hono<ApiEnv>, announcements: AnnouncementService) {
  app.post("/productions/:licenseId/announcements", async (c) => {
    const parsed = announcementSend.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const result = await announcements.send(c.get("actor"), c.req.param("licenseId"), parsed.data);
    return result ? c.json(result, 201) : c.json({ error: "Production was not found" }, 404);
  });

  app.get("/me/notices", async (c) => {
    return c.json({ notices: await announcements.listMine(c.get("actor")) });
  });

  app.post("/me/notices/:id/read", async (c) => {
    const read = await announcements.markRead(c.get("actor"), c.req.param("id"));
    return read ? c.json({ read: true }) : c.json({ error: "Notice was not found" }, 404);
  });

  app.put("/productions/:licenseId/reminder", async (c) => {
    const parsed = z.object({ remindMinutes: z.number().int().nullable() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const reminder = await announcements.setReminder(c.get("actor"), c.req.param("licenseId"), parsed.data.remindMinutes);
    return reminder ? c.json(reminder) : c.json({ error: "Production was not found" }, 404);
  });

  app.post("/internal/reminders", async (c) => {
    return c.json(await announcements.runReminders(c.get("actor")));
  });
}
