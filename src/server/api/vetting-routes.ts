import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { VettingService } from "@/server/vetting/vetting-service";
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

const target = {
  targetType: z.enum(["book", "song"]).optional(),
  songId: z.string().nullable().optional(),
};

export function registerVettingRoutes(app: Hono<Env>, vetting: VettingService) {
  app.get("/lab-projects/:id/vetting", async (c) => {
    try {
      const vettingStatus = await vetting.status(c.get("actor"), c.req.param("id"));
      return vettingStatus ? c.json({ vetting: vettingStatus }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/vetting/rounds", async (c) => {
    const parsed = z.object({ audience: z.enum(["public", "project"]).optional(), snapshot: z.boolean().optional() }).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const vettingStatus = await vetting.startRound(c.get("actor"), c.req.param("id"), parsed.data);
      return vettingStatus ? c.json({ vetting: vettingStatus }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/vetting/rules", async (c) => {
    const parsed = z.object({ ...target, minReviews: z.number().optional(), minScore: z.number().nullable().optional(), requireComment: z.boolean().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const vettingStatus = await vetting.setRule(c.get("actor"), c.req.param("id"), parsed.data);
      return vettingStatus ? c.json({ vetting: vettingStatus }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/vetting/reviews", async (c) => {
    const parsed = z.object({ ...target, score: z.number().nullable().optional(), body: z.string().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const vettingStatus = await vetting.review(c.get("actor"), c.req.param("id"), parsed.data);
      return vettingStatus ? c.json({ vetting: vettingStatus }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/vetting/approvals", async (c) => {
    const parsed = z.object(target).safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const vettingStatus = await vetting.approve(c.get("actor"), c.req.param("id"), parsed.data);
      return vettingStatus ? c.json({ vetting: vettingStatus }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/vetting/enter-beta-prep", async (c) => {
    try {
      const vettingStatus = await vetting.enterBetaPrep(c.get("actor"), c.req.param("id"));
      return vettingStatus ? c.json({ vetting: vettingStatus }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
