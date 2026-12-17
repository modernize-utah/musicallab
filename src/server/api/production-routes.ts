import { Hono } from "hono";
import { z } from "zod";
import type { AssetService } from "@/server/script/asset-service";
import type { NoteService } from "@/server/script/note-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

const noteInput = z.object({
  targetType: z.string().optional(),
  targetId: z.string().optional(),
  body: z.string().optional(),
});
const assetInput = z.object({
  label: z.string().optional(),
  tags: z.array(z.string()).optional(),
  pathname: z.string().optional(),
  contentType: z.string().optional(),
  size: z.number().optional(),
  authorship: z.string().optional(),
});

export function registerProductionRoutes(app: Hono<ApiEnv>, notes: NoteService, assets: AssetService) {
  app.get("/lab-projects/:id/notes", async (c) => {
    const list = await notes.listNotes(c.get("actor"), c.req.param("id"), {
      targetType: c.req.query("targetType"),
      targetId: c.req.query("targetId"),
    });
    return list ? c.json(list) : missingProject();
  });

  app.post("/lab-projects/:id/notes", async (c) => {
    const parsed = noteInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const note = await notes.createNote(c.get("actor"), c.req.param("id"), parsed.data);
    return note ? c.json({ note }, 201) : missingProject();
  });

  app.patch("/lab-projects/:id/notes/:noteId", async (c) => {
    const parsed = z.object({ body: z.string().optional() }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const note = await notes.updateNote(c.get("actor"), c.req.param("id"), c.req.param("noteId"), parsed.data);
    return note ? c.json({ note }) : missingProject();
  });

  app.delete("/lab-projects/:id/notes/:noteId", async (c) => {
    const note = await notes.deleteNote(c.get("actor"), c.req.param("id"), c.req.param("noteId"));
    return note ? c.body(null, 204) : missingProject();
  });

  app.get("/lab-projects/:id/assets", async (c) => {
    const list = await assets.listAssets(c.get("actor"), c.req.param("id"));
    return list ? c.json(list) : missingProject();
  });

  app.post("/lab-projects/:id/assets", async (c) => {
    const parsed = assetInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const asset = await assets.createAsset(c.get("actor"), c.req.param("id"), parsed.data);
    return asset ? c.json({ asset }, 201) : missingProject();
  });

  app.patch("/lab-projects/:id/assets/:assetId", async (c) => {
    const parsed = z.object({ label: z.string().optional(), tags: z.array(z.string()).optional() }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const asset = await assets.updateAsset(c.get("actor"), c.req.param("id"), c.req.param("assetId"), parsed.data);
    return asset ? c.json({ asset }) : missingProject();
  });

  app.delete("/lab-projects/:id/assets/:assetId", async (c) => {
    const asset = await assets.deleteAsset(c.get("actor"), c.req.param("id"), c.req.param("assetId"));
    return asset ? c.body(null, 204) : missingProject();
  });
}
