import { Hono } from "hono";
import { z } from "zod";
import type { VersionService } from "@/server/script/version-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

export function registerVersionRoutes(app: Hono<ApiEnv>, versions: VersionService) {
  app.get("/lab-projects/:id/versions", async (c) => {
    const list = await versions.listVersions(c.get("actor"), c.req.param("id"));
    return list ? c.json(list) : missingProject();
  });

  app.post("/lab-projects/:id/versions", async (c) => {
    const parsed = z.object({ label: z.string().optional() }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const version = await versions.snapshot(c.get("actor"), c.req.param("id"), parsed.data);
    return version ? c.json({ version }, 201) : missingProject();
  });

  app.get("/lab-projects/:id/versions/:versionId", async (c) => {
    const version = await versions.getVersion(c.get("actor"), c.req.param("id"), c.req.param("versionId"));
    return version ? c.json({ version }) : missingProject();
  });

  app.get("/lab-projects/:id/scenes/:sceneId/revisions", async (c) => {
    const revisions = await versions.listSceneRevisions(c.get("actor"), c.req.param("id"), c.req.param("sceneId"));
    return revisions ? c.json({ revisions }) : missingProject();
  });

  app.get("/lab-projects/:id/songs/:songId/revisions", async (c) => {
    const revisions = await versions.listSongRevisions(c.get("actor"), c.req.param("id"), c.req.param("songId"));
    return revisions ? c.json({ revisions }) : missingProject();
  });
}
