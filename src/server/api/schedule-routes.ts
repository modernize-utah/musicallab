import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { EVENT_KINDS, type createScheduleService } from "@/server/productions/schedule-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };
type Schedule = ReturnType<typeof createScheduleService>;

const eventInput = z.object({
  kind: z.string(),
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  location: z.string().optional(),
  sceneId: z.string().nullable().optional(),
  songId: z.string().nullable().optional(),
});

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Production was not found" }, { status: 404 });
}

export function registerPublicScheduleRoute(app: Hono<Env>, schedule: Schedule) {
  app.get("/calendars/:token", async (c) => {
    const body = await schedule.feed(c.req.param("token"));
    if (!body) return c.json({ error: "Calendar was not found" }, 404);
    return c.text(body, 200, { "content-type": "text/calendar; charset=utf-8" });
  });
}

export function registerScheduleRoutes(app: Hono<Env>, schedule: Schedule) {
  app.get("/productions/:licenseId/events", async (c) => {
    try {
      const board = await schedule.list(c.get("actor"), c.req.param("licenseId"));
      return board ? c.json(board) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/events", async (c) => {
    const parsed = eventInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    if (!EVENT_KINDS.includes(parsed.data.kind as (typeof EVENT_KINDS)[number])) {
      return Response.json({ error: "Choose an event kind" }, { status: 400 });
    }
    try {
      const event = await schedule.create(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return event ? c.json({ event }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/productions/:licenseId/events/:eventId", async (c) => {
    const parsed = eventInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const event = await schedule.update(c.get("actor"), c.req.param("licenseId"), c.req.param("eventId"), parsed.data);
      return event ? c.json({ event }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/productions/:licenseId/events/:eventId", async (c) => {
    try {
      const removed = await schedule.remove(c.get("actor"), c.req.param("licenseId"), c.req.param("eventId"));
      return removed ? c.json({ removed: true }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/calendar-token", async (c) => {
    try {
      const feed = await schedule.rotateFeed(c.get("actor"), c.req.param("licenseId"));
      return feed ? c.json(feed, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/schedule.pdf", async (c) => {
    try {
      const bytes = await schedule.eventPdf(c.get("actor"), c.req.param("licenseId"));
      if (!bytes) return missing();
      return new Response(Buffer.from(bytes), {
        headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="schedule.pdf"' },
      });
    } catch (error) {
      return caught(error);
    }
  });
}
