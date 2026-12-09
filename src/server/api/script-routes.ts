import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { ScriptService } from "@/server/script/script-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };

const titleInput = z.object({ title: z.string().optional() });
const idsInput = z.object({ ids: z.array(z.string()) });
const presenceInput = z.object({
  characterIds: z.array(z.string()).default([]),
  ensembleIds: z.array(z.string()).default([]),
  locationIds: z.array(z.string()).default([]),
});
const contentInput = z.object({
  kind: z.string().optional(),
  body: z.string().optional(),
  position: z.number().optional(),
});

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

export function registerScriptRoutes(app: Hono<Env>, script: ScriptService) {
  app.get("/lab-projects/:id/script", async (c) => {
    try {
      const tree = await script.tree(c.get("actor"), c.req.param("id"));
      return tree ? c.json({ script: tree }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/acts", async (c) => {
    try {
      const acts = await script.listActs(c.get("actor"), c.req.param("id"));
      return acts ? c.json({ acts }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/acts", async (c) => {
    const parsed = titleInput.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const act = await script.createAct(c.get("actor"), c.req.param("id"), parsed.data);
      return act ? c.json({ act }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/acts/reorder", async (c) => {
    const parsed = idsInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const acts = await script.reorderActs(c.get("actor"), c.req.param("id"), parsed.data.ids);
      return acts ? c.json({ acts }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/lab-projects/:id/acts/:actId", async (c) => {
    const parsed = titleInput.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const act = await script.updateAct(c.get("actor"), c.req.param("id"), c.req.param("actId"), parsed.data);
      return act ? c.json({ act }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/lab-projects/:id/acts/:actId", async (c) => {
    try {
      const act = await script.deleteAct(c.get("actor"), c.req.param("id"), c.req.param("actId"));
      return act ? c.body(null, 204) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/acts/:actId/scenes", async (c) => {
    try {
      const scenes = await script.listScenes(c.get("actor"), c.req.param("id"), c.req.param("actId"));
      return scenes ? c.json({ scenes }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/acts/:actId/scenes", async (c) => {
    const parsed = titleInput.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const scene = await script.createScene(c.get("actor"), c.req.param("id"), c.req.param("actId"), parsed.data);
      return scene ? c.json({ scene }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/lab-projects/:id/scenes/:sceneId", async (c) => {
    const parsed = titleInput.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const scene = await script.updateScene(c.get("actor"), c.req.param("id"), c.req.param("sceneId"), parsed.data);
      return scene ? c.json({ scene }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/lab-projects/:id/scenes/:sceneId", async (c) => {
    try {
      const scene = await script.deleteScene(c.get("actor"), c.req.param("id"), c.req.param("sceneId"));
      return scene ? c.body(null, 204) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/scenes/:sceneId/presence", async (c) => {
    const parsed = presenceInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const presence = await script.setPresence(c.get("actor"), c.req.param("id"), c.req.param("sceneId"), parsed.data);
      return presence ? c.json({ presence }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/scenes/:sceneId/contents", async (c) => {
    try {
      const contents = await script.listContents(c.get("actor"), c.req.param("id"), c.req.param("sceneId"));
      return contents ? c.json({ contents }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/scenes/:sceneId/contents", async (c) => {
    const parsed = contentInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const content = await script.createContent(c.get("actor"), c.req.param("id"), c.req.param("sceneId"), parsed.data);
      return content ? c.json({ content }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/scenes/:sceneId/contents/reorder", async (c) => {
    const parsed = idsInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const contents = await script.reorderContents(c.get("actor"), c.req.param("id"), c.req.param("sceneId"), parsed.data.ids);
      return contents ? c.json({ contents }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/scenes/:sceneId/render", async (c) => {
    try {
      const rendered = await script.renderScene(c.get("actor"), c.req.param("id"), c.req.param("sceneId"));
      return rendered ? c.json(rendered) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/lab-projects/:id/contents/:contentId", async (c) => {
    const parsed = contentInput.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const content = await script.updateContent(c.get("actor"), c.req.param("id"), c.req.param("contentId"), parsed.data);
      return content ? c.json({ content }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/lab-projects/:id/contents/:contentId", async (c) => {
    try {
      const content = await script.deleteContent(c.get("actor"), c.req.param("id"), c.req.param("contentId"));
      return content ? c.body(null, 204) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
