import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { FULFILLMENTS, MILESTONE_KINDS, NEED_CATEGORIES } from "@/lib/plan";
import type { PlanService } from "@/server/planning/plan-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };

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

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Project was not found" }, { status: 404 });
}

export function registerPlanRoutes(app: Hono<Env>, plans: PlanService) {
  app.get("/lab-projects/:id/plan", async (c) => {
    try {
      const plan = await plans.getPlan(c.get("actor"), c.req.param("id"));
      return plan ? c.json({ plan }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/plan", async (c) => {
    const parsed = z.object({ summary: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const plan = await plans.saveSummary(c.get("actor"), c.req.param("id"), parsed.data.summary);
      return plan ? c.json({ plan }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/needs", async (c) => {
    const parsed = needInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const need = await plans.addNeed(c.get("actor"), c.req.param("id"), parsed.data);
      return need ? c.json({ need }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/lab-projects/:id/needs/:needId", async (c) => {
    const parsed = needInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const need = await plans.updateNeed(c.get("actor"), c.req.param("id"), c.req.param("needId"), parsed.data);
      return need ? c.json({ need }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/lab-projects/:id/needs/:needId", async (c) => {
    try {
      const need = await plans.deleteNeed(c.get("actor"), c.req.param("id"), c.req.param("needId"));
      return need ? c.body(null, 204) : missing();
    } catch (error) {
      return caught(error);
    }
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
    try {
      const milestone = await plans.addMilestone(c.get("actor"), c.req.param("id"), parsed.data);
      return milestone ? c.json({ milestone }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/me/skills", async (c) => {
    try {
      const profile = await plans.getSkillProfile(c.get("actor"));
      return c.json({ profile });
    } catch (error) {
      return caught(error);
    }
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
    try {
      const profile = await plans.setSkillProfile(c.get("actor"), parsed.data);
      return c.json({ profile });
    } catch (error) {
      return caught(error);
    }
  });
}
