import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import {
  createStaffDecisionService,
  type QueuePitch,
  type StaffDecisionRepository,
  type StoredDecision,
  type StoredDecisionEvent,
} from "@/server/pitches/staff-decision-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function memory() {
  const pitches: QueuePitch[] = [
    { id: "pitch_show", title: "The River Show", ownerUserId: "user_author", status: "published" },
  ];
  const decisions: StoredDecision[] = [];
  const events: StoredDecisionEvent[] = [];
  const ratings = [{ pitchId: "pitch_show", score: 5 }];
  const reads: string[] = [];
  const repository: StaffDecisionRepository = {
    async pitch(id) {
      return pitches.find((pitch) => pitch.id === id) ?? null;
    },
    async publishedPitches() {
      reads.push("published");
      return pitches.filter((pitch) => pitch.status === "published");
    },
    async decision(pitchId) {
      return decisions.find((row) => row.pitchId === pitchId) ?? null;
    },
    async decisions() {
      return decisions;
    },
    async save(decision, event) {
      const index = decisions.findIndex((row) => row.pitchId === decision.pitchId);
      if (index >= 0) {
        decisions[index] = decision;
      } else {
        decisions.push(decision);
      }
      events.push(event);
    },
    async ratingScores() {
      return ratings.map((row) => ({ ...row }));
    },
    async thresholds() {
      return { minRatings: 1, minAverage: 4 };
    },
  };
  const platform = {
    async requireStaff(actor: Actor) {
      const staffKey = actor.method === "api-key" && actor.tenantId === PLATFORM_TENANT_ID;
      if (actor.userId === "user_staff" || staffKey) {
        return;
      }
      throw new TenantScopeError("staff required");
    },
  };
  return { repository, platform, decisions, events, ratings, reads };
}

function staff(): Actor {
  return { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", email: null, method: "api-key" };
}

describe("staff decisions", () => {
  it("refuses a member save", async () => {
    const { repository, platform } = memory();
    const service = createStaffDecisionService(repository, platform);
    const member: Actor = { tenantId: PLATFORM_TENANT_ID, userId: "user_member", email: null, method: "session" };
    await expect(
      service.save(member, "pitch_show", { score: 5, decision: "greenlit", tosCompliant: true }),
    ).rejects.toThrow(TenantScopeError);
  });

  it("keeps one current row and appends an event on the second save", async () => {
    const { repository, platform, decisions, events, ratings } = memory();
    const service = createStaffDecisionService(repository, platform);
    const before = ratings.map((row) => ({ ...row }));
    await service.save(staff(), "pitch_show", { score: 4, decision: "rejected", tosCompliant: false, comment: "Not yet" });
    await service.save(staff(), "pitch_show", { score: 5, decision: "greenlit", tosCompliant: true, comment: "Ready" });
    expect(decisions).toHaveLength(1);
    expect(events).toHaveLength(2);
    expect(decisions[0]?.score).toBe(5);
    expect(events[1]?.score).toBe(5);
    expect(events[1]?.comment).toBe("Ready");
    expect(ratings).toEqual(before);
  });

  it("hides the staff score from the author and returns nothing to another member", async () => {
    const { repository, platform } = memory();
    const service = createStaffDecisionService(repository, platform);
    await service.save(staff(), "pitch_show", { score: 5, decision: "greenlit", tosCompliant: true });
    const author: Actor = { tenantId: "tenant_school", userId: "user_author", email: null, method: "session" };
    const standing = await service.eligibility(author, "pitch_show");
    expect(standing?.eligible).toBe(true);
    expect(standing).not.toHaveProperty("score");
    const owned = await service.getForOwner(author, "pitch_show");
    expect(owned?.decision).toBe("greenlit");
    expect(owned).not.toHaveProperty("score");
    const other: Actor = { tenantId: PLATFORM_TENANT_ID, userId: "user_other", email: null, method: "session" };
    await expect(service.getForOwner(other, "pitch_show")).resolves.toBeNull();
  });

  it("does not read decisions for a producer", async () => {
    const { repository, platform, reads } = memory();
    const service = createStaffDecisionService(repository, platform);
    const producer: Actor = { tenantId: "tenant_school", userId: null, email: null, method: "api-key" };
    await expect(service.listQueue(producer)).rejects.toThrow(TenantScopeError);
    expect(reads).toEqual([]);
  });
});
