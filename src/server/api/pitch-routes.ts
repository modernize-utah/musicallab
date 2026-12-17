import { Hono } from "hono";
import { type ApiEnv, invalid, notFound } from "@/server/api/hono-helpers";
import type { PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import { materialCreate, pitchCreate, pitchText, ratingInput } from "@/server/pitches/schemas";

export function registerPublicPitchRoutes(app: Hono<ApiEnv>, pitches: PitchService, ratings: RatingService) {
  app.get("/pitches/published", async (c) => c.json({ pitches: await pitches.listPublished() }));

  app.get("/pitches/:id/rating-summary", async (c) =>
    c.json({ summary: await ratings.summary(c.req.param("id")) }),
  );
}

export function registerPitchRoutes(app: Hono<ApiEnv>, pitches: PitchService, ratings: RatingService) {
  app.post("/pitches", async (c) => {
    const parsed = pitchCreate.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const pitch = await pitches.create(c.get("actor"), parsed.data);
    return c.json({ pitch }, 201);
  });

  app.get("/pitches", async (c) => c.json({ pitches: await pitches.list(c.get("actor")) }));

  app.get("/pitches/:id", async (c) => {
    const pitch = await pitches.get(c.get("actor"), c.req.param("id"));
    return pitch ? c.json({ pitch }) : notFound("Pitch was not found");
  });

  app.patch("/pitches/:id", async (c) => {
    const parsed = pitchText.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    return c.json({ pitch: await pitches.update(c.get("actor"), c.req.param("id"), parsed.data) });
  });

  app.post("/pitches/:id/materials", async (c) => {
    const parsed = materialCreate.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const pitch = await pitches.addMaterial(c.get("actor"), c.req.param("id"), parsed.data);
    return c.json({ pitch }, 201);
  });

  app.delete("/pitches/:id/materials/:materialId", async (c) => {
    const pitch = await pitches.removeMaterial(c.get("actor"), c.req.param("id"), c.req.param("materialId"));
    return c.json({ pitch });
  });

  app.post("/pitches/:id/publish", async (c) =>
    c.json({ pitch: await pitches.publish(c.get("actor"), c.req.param("id")) }),
  );

  app.post("/pitches/:id/unpublish", async (c) =>
    c.json({ pitch: await pitches.unpublish(c.get("actor"), c.req.param("id")) }),
  );

  app.put("/pitches/:id/rating", async (c) => {
    const parsed = ratingInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const summary = await ratings.rate(c.get("actor"), c.req.param("id"), parsed.data.score);
    return c.json({ summary });
  });
}
