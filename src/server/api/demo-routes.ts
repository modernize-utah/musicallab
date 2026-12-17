import { Hono } from "hono";
import { z } from "zod";
import { DEMO_SLOTS } from "@/lib/demo";
import type { DemoService } from "@/server/demo/demo-package-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

export function registerDemoRoutes(app: Hono<ApiEnv>, demos: DemoService) {
  app.get("/lab-projects/:id/demo-package", async (c) => {
    const demo = await demos.status(c.get("actor"), c.req.param("id"));
    return demo ? c.json({ demo }) : missingProject();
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
    const file = await demos.putSlot(c.get("actor"), c.req.param("id"), parsed.data);
    return file ? c.json({ file }, 201) : missingProject();
  });

  app.post("/lab-projects/:id/demo-package/accept", async (c) => {
    const demo = await demos.accept(c.get("actor"), c.req.param("id"));
    return demo ? c.json({ demo }) : missingProject();
  });

  app.post("/lab-projects/:id/demo-package/revoke", async (c) => {
    const demo = await demos.revoke(c.get("actor"), c.req.param("id"));
    return demo ? c.json({ demo }) : missingProject();
  });
}
