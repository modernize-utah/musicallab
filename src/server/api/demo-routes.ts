import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { DEMO_SLOTS } from "@/lib/demo";
import type { DemoService } from "@/server/demo/demo-package-service";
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

export function registerDemoRoutes(app: Hono<Env>, demos: DemoService) {
  app.get("/lab-projects/:id/demo-package", async (c) => {
    try {
      const demo = await demos.status(c.get("actor"), c.req.param("id"));
      return demo ? c.json({ demo }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/demo-slots", async (c) => {
    const parsed = z
      .object({
        slot: z.enum(DEMO_SLOTS).optional(),
        songId: z.string().nullable().optional(),
        authorship: z.string().optional(),
        pathname: z.string().optional(),
        label: z.string().optional(),
        contentType: z.string().optional(),
        size: z.number().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const file = await demos.putSlot(c.get("actor"), c.req.param("id"), parsed.data);
      return file ? c.json({ file }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/demo-package/accept", async (c) => {
    try {
      const demo = await demos.accept(c.get("actor"), c.req.param("id"));
      return demo ? c.json({ demo }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/demo-package/revoke", async (c) => {
    try {
      const demo = await demos.revoke(c.get("actor"), c.req.param("id"));
      return demo ? c.json({ demo }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
