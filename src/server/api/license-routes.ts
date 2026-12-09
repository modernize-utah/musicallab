import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { LicenseService } from "@/server/license/license-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Production was not found" }, { status: 404 });
}

export function registerLicenseRoutes(app: Hono<Env>, licenses: LicenseService) {
  app.post("/catalog/:slug/licenses", async (c) => {
    const parsed = z
      .object({ companyName: z.string().optional(), producerTenantId: z.string().nullable().optional() })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const license = await licenses.accept(c.get("actor"), { slug: c.req.param("slug"), ...parsed.data });
      return license ? c.json({ license }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions", async (c) => {
    try {
      return c.json({ productions: await licenses.list(c.get("actor")) });
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/script", async (c) => {
    try {
      const script = await licenses.getProduction(c.get("actor"), c.req.param("licenseId"));
      return script ? c.json({ script }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
