import { Hono } from "hono";
import { type ApiEnv, invalid, missingProject, notFound } from "@/server/api/hono-helpers";
import type { CompanyService } from "@/server/script/company-service";
import type { CreditService } from "@/server/script/credit-service";
import { creditCreate, creditUpdate, namedRowCreate, namedRowUpdate } from "@/server/script/schemas";

export function registerCreditRoutes(app: Hono<ApiEnv>, credits: CreditService) {
  app.get("/lab-projects/:id/credits", async (c) => {
    const rows = await credits.list(c.get("actor"), c.req.param("id"));
    return rows ? c.json({ credits: rows }) : missingProject();
  });

  app.post("/lab-projects/:id/credits", async (c) => {
    const parsed = creditCreate.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const credit = await credits.create(c.get("actor"), c.req.param("id"), parsed.data);
    return credit ? c.json({ credit }, 201) : missingProject();
  });

  app.patch("/lab-projects/:id/credits/:creditId", async (c) => {
    const parsed = creditUpdate.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const credit = await credits.update(c.get("actor"), c.req.param("id"), c.req.param("creditId"), parsed.data);
    return credit ? c.json({ credit }) : notFound("Credit was not found");
  });

  app.delete("/lab-projects/:id/credits/:creditId", async (c) => {
    const credit = await credits.remove(c.get("actor"), c.req.param("id"), c.req.param("creditId"));
    return credit ? c.body(null, 204) : notFound("Credit was not found");
  });
}

export function registerCompanyRoutes(app: Hono<ApiEnv>, company: CompanyService) {
  const named = {
    characters: {
      list: company.listCharacters,
      create: company.createCharacter,
      update: company.updateCharacter,
      remove: company.deleteCharacter,
    },
    ensembles: {
      list: company.listEnsembles,
      create: company.createEnsemble,
      update: company.updateEnsemble,
      remove: company.deleteEnsemble,
    },
    locations: {
      list: company.listLocations,
      create: company.createLocation,
      update: company.updateLocation,
      remove: company.deleteLocation,
    },
  } as const;

  for (const [segment, methods] of Object.entries(named)) {
    const single = segment.slice(0, -1);
    app.get(`/lab-projects/:id/${segment}`, async (c) => {
      const rows = await methods.list(c.get("actor"), c.req.param("id"));
      return rows ? c.json({ [segment]: rows }) : missingProject();
    });
    app.post(`/lab-projects/:id/${segment}`, async (c) => {
      const parsed = namedRowCreate.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return invalid();
      const row = await methods.create(c.get("actor"), c.req.param("id"), parsed.data);
      return row ? c.json({ [single]: row }, 201) : missingProject();
    });
    app.patch(`/lab-projects/:id/${segment}/:rowId`, async (c) => {
      const parsed = namedRowUpdate.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return invalid();
      const row = await methods.update(c.get("actor"), c.req.param("id"), c.req.param("rowId"), parsed.data);
      return row ? c.json({ [single]: row }) : notFound("That record was not found");
    });
    app.delete(`/lab-projects/:id/${segment}/:rowId`, async (c) => {
      const row = await methods.remove(c.get("actor"), c.req.param("id"), c.req.param("rowId"));
      return row ? c.body(null, 204) : notFound("That record was not found");
    });
  }
}
