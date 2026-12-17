import { Hono } from "hono";
import { z } from "zod";
import { BETA_SLOTS } from "@/lib/beta";
import type { BetaService } from "@/server/beta/beta-package-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

export function registerBetaRoutes(app: Hono<ApiEnv>, betas: BetaService) {
  app.get("/lab-projects/:id/beta-package", async (c) => {
    const beta = await betas.status(c.get("actor"), c.req.param("id"));
    return beta ? c.json({ beta }) : missingProject();
  });

  app.put("/lab-projects/:id/beta-slots", async (c) => {
    const parsed = z
      .object({
        slot: z.enum(BETA_SLOTS).optional(),
        songId: z.string().nullable().optional(),
        authorship: z.string().optional(),
        pathname: z.string().optional(),
        label: z.string().optional(),
        tags: z.array(z.string()).optional(),
        contentType: z.string().optional(),
        size: z.number().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const file = await betas.putSlot(c.get("actor"), c.req.param("id"), parsed.data);
    return file ? c.json({ file }, 201) : missingProject();
  });

  app.post("/lab-projects/:id/beta-package/accept", async (c) => {
    const beta = await betas.accept(c.get("actor"), c.req.param("id"));
    return beta ? c.json({ beta }) : missingProject();
  });

  app.post("/lab-projects/:id/beta-package/revoke", async (c) => {
    const beta = await betas.revoke(c.get("actor"), c.req.param("id"));
    return beta ? c.json({ beta }) : missingProject();
  });
}
