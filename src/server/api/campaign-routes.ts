import { Hono } from "hono";
import { z } from "zod";
import type { CampaignService } from "@/server/planning/campaign-service";
import { type ApiEnv, missingProject } from "@/server/api/hono-helpers";

export function registerCampaignRoutes(app: Hono<ApiEnv>, campaigns: CampaignService) {
  app.get("/lab-projects/:id/campaign", async (c) => {
    const campaign = await campaigns.getCampaign(c.get("actor"), c.req.param("id"));
    return campaign ? c.json({ campaign }) : missingProject();
  });

  app.put("/lab-projects/:id/campaign", async (c) => {
    const parsed = z.object({ story: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const campaign = await campaigns.saveStory(c.get("actor"), c.req.param("id"), parsed.data.story);
    return campaign ? c.json({ campaign }) : missingProject();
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
    const pkg = await campaigns.addPackage(c.get("actor"), c.req.param("id"), parsed.data);
    return pkg ? c.json({ package: pkg }, 201) : missingProject();
  });

  app.post("/lab-projects/:id/campaign/publish", async (c) => {
    const campaign = await campaigns.publish(c.get("actor"), c.req.param("id"));
    return campaign ? c.json({ campaign }) : missingProject();
  });

  app.post("/lab-projects/:id/campaign/confirm-providers", async (c) => {
    const campaign = await campaigns.confirmProviders(c.get("actor"), c.req.param("id"));
    return campaign ? c.json({ campaign }) : missingProject();
  });

  app.post("/lab-projects/:id/campaign/open-demo", async (c) => {
    const campaign = await campaigns.openDemoCreation(c.get("actor"), c.req.param("id"));
    return campaign ? c.json({ campaign }) : missingProject();
  });

  app.post("/staff/contributions/:id/paid", async (c) => {
    const parsed = z.object({ reference: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const contribution = await campaigns.recordPaid(c.get("actor"), c.req.param("id"), parsed.data.reference);
    return contribution ? c.json({ contribution }) : c.json({ error: "Contribution was not found" }, 404);
  });
}

export function registerPublicCampaignRoute(app: Hono<ApiEnv>, campaigns: CampaignService) {
  app.get("/campaigns/:slug", async (c) => {
    const campaign = await campaigns.getPublic(c.req.param("slug"));
    return campaign ? c.json({ campaign }) : c.json({ error: "Campaign was not found" }, 404);
  });
}
