import { Hono } from "hono";
import { EVENT_KINDS, type ScheduleService } from "@/server/productions/schedule-service";
import { type ApiEnv, missingProduction } from "@/server/api/hono-helpers";
import { eventInput } from "@/server/productions/schemas";

export function registerPublicScheduleRoute(app: Hono<ApiEnv>, schedule: ScheduleService) {
  app.get("/calendars/:token", async (c) => {
    const body = await schedule.feed(c.req.param("token"));
    if (!body) return c.json({ error: "Calendar was not found" }, 404);
    return c.text(body, 200, { "content-type": "text/calendar; charset=utf-8" });
  });
}

export function registerScheduleRoutes(app: Hono<ApiEnv>, schedule: ScheduleService) {
  app.get("/productions/:licenseId/events", async (c) => {
    const board = await schedule.list(c.get("actor"), c.req.param("licenseId"));
    return board ? c.json(board) : missingProduction();
  });

  app.post("/productions/:licenseId/events", async (c) => {
    const parsed = eventInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    if (!EVENT_KINDS.includes(parsed.data.kind as (typeof EVENT_KINDS)[number])) {
      return Response.json({ error: "Choose an event kind" }, { status: 400 });
    }
    const event = await schedule.create(c.get("actor"), c.req.param("licenseId"), parsed.data);
    return event ? c.json({ event }, 201) : missingProduction();
  });

  app.patch("/productions/:licenseId/events/:eventId", async (c) => {
    const parsed = eventInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const event = await schedule.update(c.get("actor"), c.req.param("licenseId"), c.req.param("eventId"), parsed.data);
    return event ? c.json({ event }) : missingProduction();
  });

  app.delete("/productions/:licenseId/events/:eventId", async (c) => {
    const removed = await schedule.remove(c.get("actor"), c.req.param("licenseId"), c.req.param("eventId"));
    return removed ? c.json({ removed: true }) : missingProduction();
  });

  app.post("/productions/:licenseId/calendar-token", async (c) => {
    const feed = await schedule.rotateFeed(c.get("actor"), c.req.param("licenseId"));
    return feed ? c.json(feed, 201) : missingProduction();
  });

  app.get("/productions/:licenseId/schedule.pdf", async (c) => {
    const bytes = await schedule.eventPdf(c.get("actor"), c.req.param("licenseId"));
    if (!bytes) return missingProduction();
    return new Response(Buffer.from(bytes), {
      headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="schedule.pdf"' },
    });
  });
}
