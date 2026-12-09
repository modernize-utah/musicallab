import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { VersionService } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Project was not found" }, { status: 404 });
}

export function registerVersionRoutes(app: Hono<Env>, versions: VersionService) {
  app.get("/lab-projects/:id/versions", async (c) => {
    try {
      const list = await versions.listVersions(c.get("actor"), c.req.param("id"));
      return list ? c.json(list) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/versions", async (c) => {
    const parsed = z.object({ label: z.string().optional() }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const version = await versions.snapshot(c.get("actor"), c.req.param("id"), parsed.data);
      return version ? c.json({ version }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/versions/:versionId", async (c) => {
    try {
      const version = await versions.getVersion(c.get("actor"), c.req.param("id"), c.req.param("versionId"));
      return version ? c.json({ version }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/scenes/:sceneId/revisions", async (c) => {
    try {
      const revisions = await versions.listSceneRevisions(c.get("actor"), c.req.param("id"), c.req.param("sceneId"));
      return revisions ? c.json({ revisions }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/songs/:songId/revisions", async (c) => {
    try {
      const revisions = await versions.listSongRevisions(c.get("actor"), c.req.param("id"), c.req.param("songId"));
      return revisions ? c.json({ revisions }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
