import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createCampaignService, assertDemoReady, paidCents, type CampaignRecord, type CampaignRepository, type Contribution, type PackageRecord } from "@/server/planning/campaign-service";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function world() {
  const state: {
    planGoalCents: number | null;
    needs: Array<{ fulfillment: "owner" | "volunteer" | "paid"; providerUserId: string | null }>;
    funding: { id: string; status: "pending" | "reached" } | null;
    campaign: CampaignRecord | null;
    packages: PackageRecord[];
    contributions: Contribution[];
    workflowPhase: string;
    catalogStatus: string;
  } = {
    planGoalCents: 5000,
    needs: [{ fulfillment: "volunteer", providerUserId: null }],
    funding: { id: "mile_funds", status: "pending" },
    campaign: null,
    packages: [],
    contributions: [],
    workflowPhase: "planning",
    catalogStatus: "in_development",
  };
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "project_manager" | "collaborator" }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" }]],
    ["user_staff", []],
  ]);
  const repository: CampaignRepository = {
    async read() {
      return {
        project: { id: "proj_a", title: "Show", slug: "show", workflowPhase: state.workflowPhase, catalogStatus: state.catalogStatus },
        planGoalCents: state.planGoalCents,
        needs: state.needs,
        funding: state.funding,
        campaign: state.campaign,
        packages: state.packages,
        contributions: state.contributions,
      };
    },
    async saveCampaign(campaign) {
      state.campaign = campaign;
    },
    async savePackage(pkg) {
      state.packages.push(pkg);
    },
    async saveContribution(row) {
      state.contributions.push(row);
    },
    async confirm() {
      if (!state.campaign) {
        throw new ValidationError("Publish the campaign before confirming providers");
      }
      state.campaign = { ...state.campaign, providersConfirmed: true };
    },
    async applyDemo() {
      const raised = paidCents(state.contributions);
      assertDemoReady({
        providersConfirmed: state.campaign?.providersConfirmed ?? false,
        paidCents: raised,
        goalCents: state.campaign?.goalCents ?? 0,
        funding: Boolean(state.funding),
      });
      if (state.funding) {
        state.funding = { ...state.funding, status: "reached" };
      }
      state.workflowPhase = "demo_creation";
      return { workflowPhase: state.workflowPhase, catalogStatus: state.catalogStatus };
    },
    async publicView(slug) {
      if (slug !== "show" || state.campaign?.status !== "published") {
        return null;
      }
      return {
        title: "Show",
        slug,
        story: state.campaign.story,
        goalCents: state.campaign.goalCents,
        paidCents: paidCents(state.contributions),
        packages: state.packages.map((pkg) => ({
          id: pkg.id,
          name: pkg.name,
          priceCents: pkg.priceCents,
          inventory: pkg.inventory,
          perks: pkg.perks.map(({ perkType, quantity }) => ({ perkType, quantity })),
        })),
      };
    },
    async publishedOffer(slug, packageId) {
      if (slug !== "show" || state.campaign?.status !== "published") {
        return null;
      }
      const pkg = state.packages.find((item) => item.id === packageId);
      return pkg && state.campaign ? { campaignId: state.campaign.id, priceCents: pkg.priceCents } : null;
    },
    async contribution(id) {
      const row = state.contributions.find((item) => item.id === id);
      if (!row) {
        return null;
      }
      const pkg = state.packages.find((item) => item.id === row.packageId);
      const paidCount = state.contributions.filter((item) => item.packageId === row.packageId && item.status === "paid").length;
      return { ...row, inventory: pkg?.inventory ?? 0, paidCount };
    },
    async markPaid(id, reference) {
      const row = state.contributions.find((item) => item.id === id);
      if (row) {
        row.status = "paid";
        row.zeffyReference = reference;
      }
    },
  };
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async (actor) => {
      if (actor.userId !== "user_staff" && actor.userId !== "user_pm") {
        throw new TenantScopeError("staff required");
      }
    },
  );
  const service = createCampaignService(repository, gate, async (userId) => roles.get(userId) ?? [], async (actor) => {
    if (actor.userId !== "user_staff" && actor.userId !== "user_pm") {
      throw new TenantScopeError("staff required");
    }
  });
  const actor = (userId: string): Actor => ({ tenantId: PLATFORM_TENANT_ID, userId, email: null, method: "session" });
  return { service, state, actor };
}

describe("fundraising", () => {
  it("rejects a perk type outside Musical Lab's list", async () => {
    const { service, state, actor } = world();
    await expect(
      service.addPackage(actor("user_pm"), "proj_a", {
        name: "Dinner",
        priceCents: 1000,
        inventory: 1,
        perks: [{ type: "dinner_with_the_cast", quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(state.packages).toHaveLength(0);
  });

  it("refuses to let the owner publish", async () => {
    const { service, state, actor } = world();
    await expect(service.publish(actor("user_owner"), "proj_a")).rejects.toBeInstanceOf(TenantScopeError);
    expect(state.campaign?.status ?? "draft").toBe("draft");
  });

  it("leaves the phase in planning when paid funds are short of the goal", async () => {
    const { service, state, actor } = world();
    state.needs = [{ fulfillment: "paid", providerUserId: "user_pro" }];
    await service.addPackage(actor("user_pm"), "proj_a", { name: "Tickets", priceCents: 5000, inventory: 2, perks: [{ type: "tickets", quantity: 2 }] });
    await service.publish(actor("user_pm"), "proj_a");
    await service.confirmProviders(actor("user_pm"), "proj_a");
    await expect(service.openDemoCreation(actor("user_pm"), "proj_a")).rejects.toBeInstanceOf(ValidationError);
    expect(state.workflowPhase).toBe("planning");
    expect(state.funding?.status).toBe("pending");
    expect(state.catalogStatus).toBe("in_development");
  });

  it("reaches the funding milestone and demo creation together", async () => {
    const { service, state, actor } = world();
    state.needs = [{ fulfillment: "paid", providerUserId: "user_pro" }];
    const pkg = await service.addPackage(actor("user_pm"), "proj_a", {
      name: "Tickets",
      priceCents: 5000,
      inventory: 2,
      perks: [{ type: "tickets", quantity: 2 }],
    });
    await service.publish(actor("user_pm"), "proj_a");
    const pledged = await service.pledge(actor("user_owner"), "show", pkg?.id ?? "");
    await service.recordPaid(actor("user_staff"), pledged?.id ?? "", "zeffy_1");
    await service.confirmProviders(actor("user_pm"), "proj_a");
    const opened = await service.openDemoCreation(actor("user_pm"), "proj_a");
    expect(state.funding?.status).toBe("reached");
    expect(state.workflowPhase).toBe("demo_creation");
    expect(state.catalogStatus).toBe("in_development");
    expect(opened?.workflowPhase).toBe("demo_creation");
    expect(opened?.catalogStatus).toBe("in_development");
  });

  it("refuses to confirm providers while a volunteer line has no provider", async () => {
    const { service, state, actor } = world();
    await service.addPackage(actor("user_pm"), "proj_a", { name: "Tickets", priceCents: 5000, inventory: 1, perks: [{ type: "tickets", quantity: 1 }] });
    await expect(service.confirmProviders(actor("user_pm"), "proj_a")).rejects.toBeInstanceOf(ValidationError);
    expect(state.campaign?.providersConfirmed ?? false).toBe(false);
  });

  it("hides a draft campaign and giver ids from the public read", async () => {
    const { service, state, actor } = world();
    expect(await service.getPublic("show")).toBeNull();
    const pkg = await service.addPackage(actor("user_pm"), "proj_a", { name: "Tickets", priceCents: 5000, inventory: 1, perks: [{ type: "tickets", quantity: 2 }] });
    await service.publish(actor("user_pm"), "proj_a");
    await service.pledge(actor("user_owner"), "show", pkg?.id ?? "");
    const view = await service.getPublic("show");
    expect(view?.goalCents).toBe(5000);
    expect(JSON.stringify(view)).not.toContain("user_owner");
    expect(JSON.stringify(view)).not.toContain("userId");
    state.campaign = state.campaign ? { ...state.campaign, status: "draft" } : null;
    expect(await service.getPublic("show")).toBeNull();
  });
});
