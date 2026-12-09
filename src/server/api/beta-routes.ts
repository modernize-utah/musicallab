import { Hono } from "hono";
import { z } from "zod";
import { BETA_SLOTS } from "@/lib/beta";
import type { Actor } from "@/server/auth/actor";
import type { BetaService } from "@/server/beta/beta-package-service";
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

export function registerBetaRoutes(app: Hono<Env>, betas: BetaService) {
  app.get("/lab-projects/:id/beta-package", async (c) => {
    try {
      const beta = await betas.status(c.get("actor"), c.req.param("id"));
      return beta ? c.json({ beta }) : missing();
    } catch (error) {
      return caught(error);
    }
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
    try {
      const file = await betas.putSlot(c.get("actor"), c.req.param("id"), parsed.data);
      return file ? c.json({ file }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/beta-package/accept", async (c) => {
    try {
      const beta = await betas.accept(c.get("actor"), c.req.param("id"));
      return beta ? c.json({ beta }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/beta-package/revoke", async (c) => {
    try {
      const beta = await betas.revoke(c.get("actor"), c.req.param("id"));
      return beta ? c.json({ beta }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
