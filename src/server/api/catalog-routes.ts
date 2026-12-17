import { Hono } from "hono";
import { z } from "zod";
import type { CatalogService } from "@/server/catalog/catalog-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

const termsInput = z.object({
  kind: z.string().optional(),
  licensePriceCents: z.number().int().optional(),
  restrictions: z.string().optional(),
  minProductions: z.number().int().nullable().optional(),
  maxProductions: z.number().int().nullable().optional(),
});

export function registerCatalogRoutes(app: Hono<ApiEnv>, catalogs: CatalogService) {
  app.get("/lab-projects/:id/terms", async (c) => {
    const desk = await catalogs.desk(c.get("actor"), c.req.param("id"));
    return desk ? c.json({ desk }) : missingProject();
  });

  app.put("/lab-projects/:id/versions/:versionId/terms", async (c) => {
    const parsed = termsInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const terms = await catalogs.saveTerms(c.get("actor"), c.req.param("id"), c.req.param("versionId"), parsed.data);
    return terms ? c.json({ terms }) : missingProject();
  });

  app.post("/lab-projects/:id/terms/:termsId/confirm", async (c) => {
    const terms = await catalogs.confirmTerms(c.get("actor"), c.req.param("id"), c.req.param("termsId"));
    return terms ? c.json({ terms }) : missingProject();
  });

  app.put("/lab-projects/:id/public", async (c) => {
    const parsed = z.object({ publicAvailable: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const result = await catalogs.setPublic(c.get("actor"), c.req.param("id"), parsed.data.publicAvailable);
    return result ? c.json(result) : missingProject();
  });
}

export function registerPublicCatalogRoutes(app: Hono<ApiEnv>, catalogs: CatalogService) {
  app.get("/catalog", async (c) => {
    return c.json({ shows: await catalogs.listCatalog() });
  });

  app.get("/catalog/:slug", async (c) => {
    const show = await catalogs.getCatalog(c.req.param("slug"));
    return show ? c.json({ show }) : c.json({ error: "Show was not found" }, 404);
  });
}
