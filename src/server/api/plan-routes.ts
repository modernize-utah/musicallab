import { Hono } from "hono";
import { z } from "zod";
import { FULFILLMENTS, MILESTONE_KINDS, NEED_CATEGORIES } from "@/lib/plan";
import type { PlanService } from "@/server/planning/plan-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

const needInput = z.object({
  category: z.enum(NEED_CATEGORIES).optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  fulfillment: z.enum(FULFILLMENTS).optional(),
  quantity: z.number().optional(),
  unit: z.string().optional(),
  rateCents: z.number().int().optional(),
  countsAsCash: z.boolean().optional(),
  providerUserId: z.string().nullable().optional(),
});

export function registerPlanRoutes(app: Hono<ApiEnv>, plans: PlanService) {
  app.get("/lab-projects/:id/plan", async (c) => {
    const plan = await plans.getPlan(c.get("actor"), c.req.param("id"));
    return plan ? c.json({ plan }) : missingProject();
  });

  app.put("/lab-projects/:id/plan", async (c) => {
    const parsed = z.object({ summary: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const plan = await plans.saveSummary(c.get("actor"), c.req.param("id"), parsed.data.summary);
    return plan ? c.json({ plan }) : missingProject();
  });

  app.post("/lab-projects/:id/needs", async (c) => {
    const parsed = needInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const need = await plans.addNeed(c.get("actor"), c.req.param("id"), parsed.data);
    return need ? c.json({ need }, 201) : missingProject();
  });

  app.patch("/lab-projects/:id/needs/:needId", async (c) => {
    const parsed = needInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const need = await plans.updateNeed(c.get("actor"), c.req.param("id"), c.req.param("needId"), parsed.data);
    return need ? c.json({ need }) : missingProject();
  });

  app.delete("/lab-projects/:id/needs/:needId", async (c) => {
    const need = await plans.deleteNeed(c.get("actor"), c.req.param("id"), c.req.param("needId"));
    return need ? c.body(null, 204) : missingProject();
  });

  app.post("/lab-projects/:id/milestones", async (c) => {
    const parsed = z
      .object({
        title: z.string().optional(),
        kind: z.enum(MILESTONE_KINDS).optional(),
        targetOn: z.string().nullable().optional(),
        status: z.string().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const milestone = await plans.addMilestone(c.get("actor"), c.req.param("id"), parsed.data);
    return milestone ? c.json({ milestone }, 201) : missingProject();
  });

  app.get("/me/skills", async (c) => {
    const profile = await plans.getSkillProfile(c.get("actor"));
    return c.json({ profile });
  });

  app.put("/me/skills", async (c) => {
    const parsed = z
      .object({
        userId: z.string().optional(),
        skills: z.array(z.string()).optional(),
        availability: z.string().optional(),
        hourlyRateCents: z.number().int().nullable().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const profile = await plans.setSkillProfile(c.get("actor"), parsed.data);
    return c.json({ profile });
  });
}
