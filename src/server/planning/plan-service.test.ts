import type { Actor } from "@/server/auth/actor";
import { cashGoal } from "@/lib/plan";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createPlanService, type PlanRepository, type PlanSnapshot } from "@/server/planning/plan-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function world() {
  const snapshot: PlanSnapshot = { plan: null, needs: [], milestones: [], providerUserIds: [] };
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "project_manager" | "collaborator" | "voter" }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
    ["user_other", [{ projectId: "proj_b", role: "project_manager" }]],
  ]);
  const projectRoles: Array<{ userId: string; role: "collaborator" | "service_provider" }> = [{ userId: "user_pro", role: "collaborator" }];
  const repository: PlanRepository = {
    async read() {
      return {
        plan: snapshot.plan,
        needs: snapshot.needs,
        milestones: snapshot.milestones,
        providerUserIds: snapshot.providerUserIds,
      };
    },
    async saveNeeds(_projectId, plan, needs, providers) {
      snapshot.plan = plan;
      snapshot.needs = needs;
      snapshot.providerUserIds = providers;
      const next = projectRoles.filter((role) => role.role !== "service_provider" || providers.includes(role.userId));
      for (const userId of providers) {
        if (!next.some((role) => role.userId === userId && role.role === "service_provider")) {
          next.push({ userId, role: "service_provider" });
        }
      }
      projectRoles.splice(0, projectRoles.length, ...next);
    },
    async saveMilestone(milestone) {
      snapshot.milestones.push(milestone);
    },
    async skill() {
      return null;
    },
    async saveSkill() {},
  };
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" || id === "proj_b" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async (actor) => {
      if (actor.userId !== "user_staff") {
        throw new TenantScopeError("staff required");
      }
    },
  );
  const service = createPlanService(repository, gate, async (userId) => roles.get(userId) ?? [], async (actor) => {
    if (actor.userId !== "user_staff") {
      throw new TenantScopeError("staff required");
    }
  });
  const actor = (userId: string): Actor => ({ tenantId: PLATFORM_TENANT_ID, userId, email: null, method: "session" });
  return { service, snapshot, actor, projectRoles };
}

describe("plan cash", () => {
  it("keeps owner work out of the cash goal even when the client marks it as cash", async () => {
    const { service, snapshot, actor } = world();
    const need = await service.addNeed(actor("user_pm"), "proj_a", {
      category: "writing",
      title: "Lyrics",
      fulfillment: "owner",
      quantity: 2,
      rateCents: 4000,
      countsAsCash: true,
    });
    expect(need?.countsAsCash).toBe(false);
    expect(snapshot.plan?.cashGoalCents).toBe(0);
    expect(snapshot.plan?.cashGoalCents).toBe(cashGoal(snapshot.needs));
  });

  it("counts paid work and only the volunteer lines marked as cash", async () => {
    const { service, snapshot, actor } = world();
    await service.addNeed(actor("user_pm"), "proj_a", {
      category: "music",
      title: "Arranging",
      fulfillment: "paid",
      quantity: 2,
      rateCents: 2500,
      countsAsCash: false,
    });
    await service.addNeed(actor("user_pm"), "proj_a", {
      category: "performance",
      title: "Dance captain",
      fulfillment: "volunteer",
      quantity: 3,
      rateCents: 1000,
      countsAsCash: false,
    });
    await service.addNeed(actor("user_pm"), "proj_a", {
      category: "design",
      title: "Poster",
      fulfillment: "volunteer",
      quantity: 4,
      rateCents: 500,
      countsAsCash: true,
    });
    expect(snapshot.needs.find((need) => need.title === "Arranging")?.countsAsCash).toBe(true);
    expect(snapshot.plan?.cashGoalCents).toBe(7000);
    expect(snapshot.plan?.cashGoalCents).toBe(cashGoal(snapshot.needs));
  });

  it("rejects a second funding milestone and leaves the first pending", async () => {
    const { service, snapshot, actor } = world();
    const first = await service.addMilestone(actor("user_pm"), "proj_a", { title: "Demo funds", kind: "funding", status: "reached" });
    expect(first?.status).toBe("pending");
    await expect(service.addMilestone(actor("user_pm"), "proj_a", { title: "More funds", kind: "funding" })).rejects.toBeInstanceOf(ValidationError);
    expect(snapshot.milestones).toHaveLength(1);
    expect(snapshot.milestones[0]?.status).toBe("pending");
  });

  it("adds a service provider role for a paid line and removes only that role", async () => {
    const { service, snapshot, actor, projectRoles } = world();
    const need = await service.addNeed(actor("user_pm"), "proj_a", {
      category: "music",
      title: "Arranging",
      fulfillment: "paid",
      quantity: 1,
      rateCents: 5000,
      providerUserId: "user_pro",
    });
    expect(projectRoles).toEqual([
      { userId: "user_pro", role: "collaborator" },
      { userId: "user_pro", role: "service_provider" },
    ]);
    await service.deleteNeed(actor("user_pm"), "proj_a", need?.id ?? "");
    expect(projectRoles).toEqual([{ userId: "user_pro", role: "collaborator" }]);
    expect(snapshot.needs).toEqual([]);
  });

  it("lets the owner read the plan and refuses an edit", async () => {
    const { service, actor } = world();
    await expect(
      service.addNeed(actor("user_owner"), "proj_a", { category: "writing", title: "Lyrics", fulfillment: "owner" }),
    ).rejects.toBeInstanceOf(TenantScopeError);
    await expect(service.getPlan(actor("user_owner"), "proj_a")).resolves.toMatchObject({ canEdit: false, cashGoalCents: 0 });
    await expect(service.getPlan(actor("user_other"), "proj_a")).resolves.toBeNull();
    await expect(
      service.addNeed(actor("user_collab"), "proj_a", { category: "writing", title: "Lyrics", fulfillment: "owner" }),
    ).rejects.toBeInstanceOf(TenantScopeError);
  });
});
