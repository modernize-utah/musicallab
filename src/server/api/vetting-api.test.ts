import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createVettingService, type VettingRepository, type VettingSnapshot } from "@/server/vetting/vetting-service";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError } from "@/server/tenancy/errors";

function api() {
  const reviews = Array.from({ length: 10 }, (_, index) => ({
    id: `review_${index}`,
    roundId: "round_1",
    targetType: "book" as const,
    songId: null,
    userId: `user_${index}`,
    score: null,
    body: "Clear",
  }));
  const state: VettingSnapshot = {
    project: { id: "proj_a", slug: "harbor", title: "Harbor", workflowPhase: "demo_vetting", catalogStatus: "being_vetted" },
    songs: [],
    rounds: [{ id: "round_1", projectId: "proj_a", versionId: null, audience: "public", status: "open" }],
    rules: [{ id: "rule_1", roundId: "round_1", targetType: "book", songId: null, minReviews: 10, minScore: 4, requireComment: false }],
    reviews,
    approvals: [],
    lines: [],
  };
  const repository: VettingRepository = {
    async read() {
      return state;
    },
    async findBySlug() {
      return "proj_a";
    },
    async openRound() {
      throw new Error("unused");
    },
    async saveRule(rule) {
      state.rules = [rule];
    },
    async saveReview() {
      throw new Error("unused");
    },
    async saveApproval() {
      throw new Error("unused");
    },
    async enterBetaPrep() {
      if (state.project) state.project = { ...state.project, workflowPhase: "beta_prep", catalogStatus: "in_development" };
    },
  };
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" ? { id } : null;
      },
      async rolesForUser() {
        return [{ projectId: "proj_a", role: "project_manager" as const }];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  const actor: Actor = { tenantId: PLATFORM_TENANT_ID, userId: "user_pm", email: null, method: "session" };
  const app = createApi({
    authenticate: async () => actor,
    notes: { list: async () => [] } as never,
    projects: { list: async () => [] } as never,
    casting: { listNeeds: async () => [] } as never,
    platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as never,
    pitches: { listPublished: async () => [] } as never,
    ratings: { summary: async () => { throw new Error("unused"); } } as never,
    decisions: { listQueue: async () => [] } as never,
    labProjects: { list: async () => [] } as never,
    credits: { list: async () => [] } as never,
    company: { listCharacters: async () => [] } as never,
    script: { tree: async () => null } as never,
    songs: { list: async () => null } as never,
    labNotes: { listNotes: async () => null } as never,
    labAssets: { listAssets: async () => null } as never,
    versions: { listVersions: async () => null } as never,
    plans: { getPlan: async () => null } as never,
    campaigns: { getCampaign: async () => null } as never,
    demos: { status: async () => null } as never,
    vetting: createVettingService(repository, gate, async () => [{ projectId: "proj_a", role: "project_manager" }], async () => true, async () => null, (prefix) => `${prefix}_x`),
    betas: { status: async () => null } as never,
    catalogs: { listCatalog: async () => [] } as never,
    licenses: { accept: async () => null } as never,
    deliveries: { readScene: async () => null } as never,
    people: { list: async () => null } as never,
    auditions: { publish: async () => null } as never,
    schedule: { list: async () => null } as never,
    announcements: { send: async () => null } as never,
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
  });
  return { app, state };
}

describe("vetting API", () => {
  it("requires scored reviews when the minimum is 4 and comments when the minimum is empty", async () => {
    const { app } = api();
    const scored = await app.request("http://localhost/api/v1/lab-projects/proj_a/vetting", { headers: { "x-api-key": "wak_pm" } });
    const first = (await scored.json()) as { vetting: { targets: Array<{ met: boolean }> } };
    expect(first.vetting.targets[0]?.met).toBe(false);
    const updated = await app.request("http://localhost/api/v1/lab-projects/proj_a/vetting/rules", {
      method: "PUT",
      headers: { "x-api-key": "wak_pm", "content-type": "application/json" },
      body: JSON.stringify({ targetType: "book", minReviews: 10, minScore: null, requireComment: true }),
    });
    expect(updated.status).toBe(200);
    const comments = (await updated.json()) as { vetting: { targets: Array<{ met: boolean }> } };
    expect(comments.vetting.targets[0]?.met).toBe(true);
  });

  it("refuses beta prep before both people approve and leaves the phase in demo vetting", async () => {
    const { app, state } = api();
    const refused = await app.request("http://localhost/api/v1/lab-projects/proj_a/vetting/enter-beta-prep", {
      method: "POST",
      headers: { "x-api-key": "wak_pm" },
    });
    expect(refused.status).toBe(400);
    expect(state.project?.workflowPhase).toBe("demo_vetting");
  });
});
