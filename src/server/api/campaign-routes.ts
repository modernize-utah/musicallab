import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { CampaignService } from "@/server/planning/campaign-service";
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

export function registerCampaignRoutes(app: Hono<Env>, campaigns: CampaignService) {
  app.get("/lab-projects/:id/campaign", async (c) => {
    try {
      const campaign = await campaigns.getCampaign(c.get("actor"), c.req.param("id"));
      return campaign ? c.json({ campaign }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/lab-projects/:id/campaign", async (c) => {
    const parsed = z.object({ story: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const campaign = await campaigns.saveStory(c.get("actor"), c.req.param("id"), parsed.data.story);
      return campaign ? c.json({ campaign }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/campaign/packages", async (c) => {
    const parsed = z
      .object({
        name: z.string().optional(),
        priceCents: z.number().int().optional(),
        inventory: z.number().int().optional(),
        perks: z.array(z.object({ type: z.string().optional(), quantity: z.number().int().optional() })).optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const pkg = await campaigns.addPackage(c.get("actor"), c.req.param("id"), parsed.data);
      return pkg ? c.json({ package: pkg }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/campaign/publish", async (c) => {
    try {
      const campaign = await campaigns.publish(c.get("actor"), c.req.param("id"));
      return campaign ? c.json({ campaign }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/campaign/confirm-providers", async (c) => {
    try {
      const campaign = await campaigns.confirmProviders(c.get("actor"), c.req.param("id"));
      return campaign ? c.json({ campaign }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/campaign/open-demo", async (c) => {
    try {
      const campaign = await campaigns.openDemoCreation(c.get("actor"), c.req.param("id"));
      return campaign ? c.json({ campaign }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/staff/contributions/:id/paid", async (c) => {
    const parsed = z.object({ reference: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const contribution = await campaigns.recordPaid(c.get("actor"), c.req.param("id"), parsed.data.reference);
      return contribution ? c.json({ contribution }) : c.json({ error: "Contribution was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });
}

export function registerPublicCampaignRoute(app: Hono<Env>, campaigns: CampaignService) {
  app.get("/campaigns/:slug", async (c) => {
    try {
      const campaign = await campaigns.getPublic(c.req.param("slug"));
      return campaign ? c.json({ campaign }) : c.json({ error: "Campaign was not found" }, 404);
    } catch (error) {
      return caught(error);
    }
  });
}
