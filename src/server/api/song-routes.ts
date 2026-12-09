import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { SongService } from "@/server/script/song-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };

const songInput = z.object({
  sceneId: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
});
const singersInput = z.object({
  characterIds: z.array(z.string()).default([]),
  ensembleIds: z.array(z.string()).default([]),
});
const linkInput = z.object({ songId: z.string().nullable() });

function caught(error: unknown) {
  if (error instanceof ValidationError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof TenantScopeError) {
    return Response.json({ error: error.message }, { status: 403 });
  }
  throw error;
}

function missing() {
  return Response.json({ error: "Project was not found" }, { status: 404 });
}

export function registerSongRoutes(app: Hono<Env>, songs: SongService) {
  app.get("/lab-projects/:id/songs", async (c) => {
    try {
      const list = await songs.list(c.get("actor"), c.req.param("id"));
      return list ? c.json(list) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/songs", async (c) => {
    const parsed = songInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const song = await songs.create(c.get("actor"), c.req.param("id"), parsed.data);
      return song ? c.json({ song }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/lab-projects/:id/songs/:songId", async (c) => {
    const parsed = songInput.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const song = await songs.update(c.get("actor"), c.req.param("id"), c.req.param("songId"), parsed.data);
      return song ? c.json({ song }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/lab-projects/:id/songs/:songId", async (c) => {
    try {
      const song = await songs.remove(c.get("actor"), c.req.param("id"), c.req.param("songId"));
      return song ? c.body(null, 204) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/songs/:songId/move", async (c) => {
    const parsed = z.object({ sceneId: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const song = await songs.move(c.get("actor"), c.req.param("id"), c.req.param("songId"), parsed.data.sceneId);
      return song ? c.json({ song }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/songs/:songId/singers", async (c) => {
    const parsed = singersInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const singers = await songs.setSingers(c.get("actor"), c.req.param("id"), c.req.param("songId"), parsed.data);
      return singers ? c.json({ singers }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/contents/:contentId/song", async (c) => {
    const parsed = linkInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const content = await songs.linkContent(c.get("actor"), c.req.param("id"), c.req.param("contentId"), parsed.data.songId);
      return content ? c.json({ content }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
