import { Hono } from "hono";
import { z } from "zod";
import type { LicenseService } from "@/server/license/license-service";
import { type ApiEnv, missingProduction } from "@/server/api/hono-helpers";

export function registerLicenseRoutes(app: Hono<ApiEnv>, licenses: LicenseService) {
  app.post("/catalog/:slug/licenses", async (c) => {
    const parsed = z
      .object({ companyName: z.string().optional(), producerTenantId: z.string().nullable().optional() })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const license = await licenses.accept(c.get("actor"), { slug: c.req.param("slug"), ...parsed.data });
    return license ? c.json({ license }, 201) : missingProduction();
  });

  app.get("/productions", async (c) => {
    return c.json({ productions: await licenses.list(c.get("actor")) });
  });

  app.get("/productions/:licenseId/script", async (c) => {
    const script = await licenses.getProduction(c.get("actor"), c.req.param("licenseId"));
    return script ? c.json({ script }) : missingProduction();
  });
}
