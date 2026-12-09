import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { CatalogService } from "@/server/catalog/catalog-service";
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

const termsInput = z.object({
  kind: z.string().optional(),
  licensePriceCents: z.number().int().optional(),
  restrictions: z.string().optional(),
  minProductions: z.number().int().nullable().optional(),
  maxProductions: z.number().int().nullable().optional(),
});

export function registerCatalogRoutes(app: Hono<Env>, catalogs: CatalogService) {
  app.get("/lab-projects/:id/terms", async (c) => {
    try {
      const desk = await catalogs.desk(c.get("actor"), c.req.param("id"));
      return desk ? c.json({ desk }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/versions/:versionId/terms", async (c) => {
    const parsed = termsInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const terms = await catalogs.saveTerms(c.get("actor"), c.req.param("id"), c.req.param("versionId"), parsed.data);
      return terms ? c.json({ terms }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/terms/:termsId/confirm", async (c) => {
    try {
      const terms = await catalogs.confirmTerms(c.get("actor"), c.req.param("id"), c.req.param("termsId"));
      return terms ? c.json({ terms }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/public", async (c) => {
    const parsed = z.object({ publicAvailable: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const result = await catalogs.setPublic(c.get("actor"), c.req.param("id"), parsed.data.publicAvailable);
      return result ? c.json(result) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}

export function registerPublicCatalogRoutes(app: Hono<Env>, catalogs: CatalogService) {
  app.get("/catalog", async (c) => {
    try {
      return c.json({ shows: await catalogs.listCatalog() });
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/catalog/:slug", async (c) => {
    try {
      const show = await catalogs.getCatalog(c.req.param("slug"));
      return show ? c.json({ show }) : c.json({ error: "Show was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });
}
