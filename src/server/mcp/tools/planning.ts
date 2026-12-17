import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import { toolResult } from "@/server/mcp/tool-result";
import type { ServiceDeps } from "@/server/service-deps";

export function registerPlanningTools(server: McpServer, actor: Actor, { plans, campaigns }: ServiceDeps) {
  server.registerTool(
    "lab_plan_get",
    {
      title: "Read a lab project plan",
      description: "Read the cost estimate, cash goal, needs, and milestones for a lab project. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const plan = await plans.getPlan(actor, projectId);
      return toolResult({ plan });
    },
  );

  server.registerTool(
    "lab_need_create",
    {
      title: "Add a planning need",
      description: "Add a cost line to a lab project. Owner-fulfilled work has no cash cost. Paid work always counts toward the cash goal. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        category: z.string(),
        title: z.string(),
        description: z.string().optional(),
        fulfillment: z.string(),
        quantity: z.number().optional(),
        unit: z.string().optional(),
        rateCents: z.number().int().optional(),
        countsAsCash: z.boolean().optional(),
        providerUserId: z.string().nullable().optional(),
      }),
    },
    async ({ projectId, category, title, description, fulfillment, quantity, unit, rateCents, countsAsCash, providerUserId }) => {
      const need = await plans.addNeed(actor, projectId, { category, title, description, fulfillment, quantity, unit, rateCents, countsAsCash, providerUserId });
      return toolResult({ need });
    },
  );

  server.registerTool(
    "lab_skill_profile_set",
    {
      title: "Set a skill profile",
      description: "Set the signed-in member's skills, availability, and optional hourly rate. Staff may set another member's profile. Does not accept a tenant id.",
      inputSchema: z.object({
        userId: z.string().optional(),
        skills: z.array(z.string()),
        availability: z.string().optional(),
        hourlyRateCents: z.number().int().nullable().optional(),
      }),
    },
    async ({ userId, skills, availability, hourlyRateCents }) => {
      const profile = await plans.setSkillProfile(actor, { userId, skills, availability, hourlyRateCents });
      return toolResult({ profile });
    },
  );

  server.registerTool(
    "lab_package_create",
    {
      title: "Add a fundraising package",
      description: "Add a package built from Musical Lab perk types. Does not accept a tenant id.",
      inputSchema: z.object({
        projectId: z.string(),
        name: z.string(),
        priceCents: z.number().int(),
        inventory: z.number().int(),
        perks: z.array(z.object({ type: z.string(), quantity: z.number().int() })),
      }),
    },
    async ({ projectId, name, priceCents, inventory, perks }) => {
      const created = await campaigns.addPackage(actor, projectId, { name, priceCents, inventory, perks });
      return toolResult({ package: created });
    },
  );

  server.registerTool(
    "lab_campaign_publish",
    {
      title: "Publish a campaign",
      description: "Publish a campaign whose goal is the plan cash total. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const campaign = await campaigns.publish(actor, projectId);
      return toolResult({ campaign });
    },
  );

  server.registerTool(
    "lab_campaign_open_demo",
    {
      title: "Open demo creation",
      description: "Move a project into demo creation when paid funds meet the goal and providers are confirmed. Does not accept a tenant id.",
      inputSchema: z.object({ projectId: z.string() }),
    },
    async ({ projectId }) => {
      const campaign = await campaigns.openDemoCreation(actor, projectId);
      return toolResult({ campaign });
    },
  );
}
