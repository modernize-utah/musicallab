import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createVettingService, type VettingRepository, type VettingSnapshot } from "@/server/vetting/vetting-service";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function world() {
  let ids = 0;
  const state: VettingSnapshot = {
    project: { id: "proj_a", slug: "harbor", title: "Harbor", workflowPhase: "demo_vetting", catalogStatus: "being_vetted" },
    songs: [{ id: "song_1", title: "Verse" }],
    rounds: [],
    rules: [],
    reviews: [],
    approvals: [],
    lines: [],
  };
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "project_manager" | "voter" | "commenter" }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" }]],
    ["user_voter", [{ projectId: "proj_a", role: "voter" }]],
    ["user_commenter", [{ projectId: "proj_a", role: "commenter" }]],
  ]);
  const members = new Set(["user_owner", "user_pm", "user_voter", "user_commenter", "user_member"]);
  const repository: VettingRepository = {
    async read() {
      return state;
    },
    async findBySlug(slug) {
      return state.project?.slug === slug ? state.project.id : null;
    },
    async openRound(projectId, round) {
      state.rounds = state.rounds.map((item) => (item.status === "open" ? { ...item, status: "closed" as const } : item));
      const created = { id: `round_${ids}`, projectId, versionId: round.versionId, audience: round.audience, status: "open" as const };
      state.rounds.push(created);
      return created;
    },
    async saveRule(rule) {
      state.rules = [...state.rules.filter((item) => !(item.roundId === rule.roundId && item.targetType === rule.targetType && item.songId === rule.songId)), rule];
    },
    async saveReview(review) {
      const index = state.reviews.findIndex((item) => item.roundId === review.roundId && item.targetType === review.targetType && item.songId === review.songId && item.userId === review.userId);
      if (index >= 0) state.reviews[index] = { ...review, id: state.reviews[index].id };
      else state.reviews.push(review);
    },
    async saveApproval(approval) {
      const index = state.approvals.findIndex((item) => item.roundId === approval.roundId && item.targetType === approval.targetType && item.songId === approval.songId);
      if (index >= 0) state.approvals[index] = approval;
      else state.approvals.push(approval);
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
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  const service = createVettingService(
    repository,
    gate,
    async (userId) => roles.get(userId) ?? [],
    async (userId) => members.has(userId),
    async () => ({ id: `ver_${++ids}` }),
    (prefix) => `${prefix}_${++ids}`,
  );
  const actor = (userId: string): Actor => ({ tenantId: PLATFORM_TENANT_ID, userId, email: null, method: "session" });
  return { service, state, actor, roles };
}

describe("vetting", () => {
  it("refuses the owner and a project-round member who cannot score", async () => {
    const { service, actor } = world();
    await service.startRound(actor("user_pm"), "proj_a", { audience: "project", snapshot: false });
    await service.setRule(actor("user_pm"), "proj_a", { targetType: "song", songId: "song_1", minReviews: 1, minScore: 4, requireComment: false });
    await expect(service.review(actor("user_owner"), "proj_a", { targetType: "song", songId: "song_1", score: 5, body: "" })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.review(actor("user_member"), "proj_a", { targetType: "song", songId: "song_1", score: 5, body: "" })).rejects.toBeInstanceOf(TenantScopeError);
    await expect(service.review(actor("user_commenter"), "proj_a", { targetType: "song", songId: "song_1", body: "Nice" })).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("accepts a platform member on a public round", async () => {
    const { service, state, actor } = world();
    await service.startRound(actor("user_owner"), "proj_a", { audience: "public", snapshot: false });
    await service.setRule(actor("user_owner"), "proj_a", { targetType: "book", songId: null, minReviews: 1, minScore: null, requireComment: true });
    await service.review(actor("user_member"), "proj_a", { targetType: "book", songId: null, body: "The lyrics land." });
    expect(state.reviews).toHaveLength(1);
    const summary = await service.publicSummary("harbor");
    expect(summary?.targets.find((target) => target.targetType === "book")?.count).toBe(1);
    expect(JSON.stringify(summary)).not.toContain("user_member");
  });

  it("refuses approval before the rule is met and keeps the phase until both approvals exist", async () => {
    const { service, state, actor } = world();
    await service.startRound(actor("user_pm"), "proj_a", { snapshot: false });
    await service.setRule(actor("user_pm"), "proj_a", { targetType: "book", songId: null, minReviews: 1, minScore: null, requireComment: true });
    await service.setRule(actor("user_pm"), "proj_a", { targetType: "song", songId: "song_1", minReviews: 1, minScore: null, requireComment: true });
    await expect(service.approve(actor("user_owner"), "proj_a", { targetType: "book" })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.enterBetaPrep(actor("user_pm"), "proj_a")).rejects.toBeInstanceOf(ValidationError);
    expect(state.project?.workflowPhase).toBe("demo_vetting");
    await service.review(actor("user_member"), "proj_a", { targetType: "book", body: "Ready" });
    await service.review(actor("user_member"), "proj_a", { targetType: "song", songId: "song_1", body: "Ready" });
    await service.approve(actor("user_owner"), "proj_a", { targetType: "book" });
    await service.approve(actor("user_owner"), "proj_a", { targetType: "song", songId: "song_1" });
    await expect(service.enterBetaPrep(actor("user_pm"), "proj_a")).rejects.toBeInstanceOf(ValidationError);
    await service.approve(actor("user_pm"), "proj_a", { targetType: "book" });
    await service.approve(actor("user_pm"), "proj_a", { targetType: "song", songId: "song_1" });
    const opened = await service.enterBetaPrep(actor("user_owner"), "proj_a");
    expect(opened?.workflowPhase).toBe("beta_prep");
    expect(opened?.catalogStatus).toBe("in_development");
  });

  it("starts a new round without deleting the earlier reviews", async () => {
    const { service, state, actor } = world();
    await service.startRound(actor("user_pm"), "proj_a", { snapshot: true });
    await service.setRule(actor("user_pm"), "proj_a", { targetType: "book", minReviews: 1, minScore: null, requireComment: false });
    await service.review(actor("user_member"), "proj_a", { targetType: "book", score: 5, body: "" });
    const first = state.rounds[0];
    await service.startRound(actor("user_pm"), "proj_a", { snapshot: true });
    expect(state.rounds.filter((round) => round.status === "open")).toHaveLength(1);
    expect(state.reviews).toHaveLength(1);
    expect(state.reviews[0]?.roundId).toBe(first.id);
    const status = await service.status(actor("user_pm"), "proj_a");
    expect(status?.targets.find((target) => target.targetType === "book")?.count).toBe(0);
  });
});
