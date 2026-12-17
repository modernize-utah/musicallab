import { Hono } from "hono";
import { z } from "zod";
import { type ApiEnv, invalid } from "@/server/api/hono-helpers";
import type { NotesService } from "@/server/notes/notes-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { PlatformService } from "@/server/platform/platform-service";

const noteInput = z.object({
  title: z.string(),
  body: z.string().default(""),
});

export function registerPlatformRoutes(app: Hono<ApiEnv>, platform: PlatformService, ratings: RatingService) {
  app.get("/platform/me", async (c) => c.json(await platform.me(c.get("actor"))));

  app.post("/platform/staff", async (c) => {
    const parsed = z.object({ userId: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    return c.json(await platform.grantStaff(c.get("actor"), parsed.data.userId), 201);
  });

  app.put("/platform/rating-thresholds", async (c) => {
    const parsed = z.object({ minRatings: z.number(), minAverage: z.number() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    return c.json({ thresholds: await ratings.updateThresholds(c.get("actor"), parsed.data) });
  });
}

export function registerNoteRoutes(app: Hono<ApiEnv>, notes: NotesService) {
  app.get("/notes", async (c) => c.json({ notes: await notes.list(c.get("actor")) }));

  app.post("/notes", async (c) => {
    const parsed = noteInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    return c.json({ note: await notes.create(c.get("actor"), parsed.data) }, 201);
  });
}
