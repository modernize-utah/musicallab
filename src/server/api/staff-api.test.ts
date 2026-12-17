import { createTestApi } from "@/test/api";
import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { RatingService } from "@/server/pitches/rating-service";
import {
  createStaffDecisionService,
  type QueuePitch,
  type StaffDecisionRepository,
  type StoredDecision,
  type StoredDecisionEvent,
} from "@/server/pitches/staff-decision-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function app() {
  const pitches: QueuePitch[] = [
    { id: "pitch_show", title: "The River Show", ownerUserId: "user_author", status: "published" },
  ];
  const decisions: StoredDecision[] = [];
  const events: StoredDecisionEvent[] = [];
  const ratings = [{ pitchId: "pitch_show", score: 5 }];
  const repository: StaffDecisionRepository = {
    async pitch(id) {
      return pitches.find((pitch) => pitch.id === id) ?? null;
    },
    async publishedPitches() {
      return pitches;
    },
    async decision(pitchId) {
      return decisions.find((row) => row.pitchId === pitchId) ?? null;
    },
    async decisions() {
      return decisions;
    },
    async save(decision, event) {
      const index = decisions.findIndex((row) => row.pitchId === decision.pitchId);
      if (index >= 0) decisions[index] = decision;
      else decisions.push(decision);
      events.push(event);
    },
    async ratingScores() {
      return ratings.map((row) => ({ ...row }));
    },
    async thresholds() {
      return { minRatings: 1, minAverage: 4 };
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_staff", { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", email: null, method: "api-key" }],
    ["wak_member", { tenantId: PLATFORM_TENANT_ID, userId: "user_member", email: null, method: "session" }],
    ["wak_school", { tenantId: "tenant_school", userId: null, email: null, method: "api-key" }],
  ]);
  return {
    ratings,
    api: createTestApi({
      authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
      platform: {
        async requireStaff(actor: Actor) {
          if (actor.userId === "user_staff") return;
          throw new TenantScopeError("staff required");
        },
      } as never,
      ratings: { summary: async () => { throw new Error("unused"); } } as unknown as RatingService,
      decisions: createStaffDecisionService(repository, {
        async requireStaff(actor) {
          if (actor.userId === "user_staff") return;
          throw new TenantScopeError("staff required");
        },
      }),
    }),
  };
}

describe("staff decision API", () => {
  it("lets staff greenlight a pitch that passes the public gates, and keeps the public sum", async () => {
    const { api, ratings } = app();
    const member = await api.request("http://localhost/api/v1/staff/pitches", { headers: { "x-api-key": "wak_member" } });
    expect(member.status).toBe(403);
    const producer = await api.request("http://localhost/api/v1/staff/pitches", { headers: { "x-api-key": "wak_school" } });
    expect(producer.status).toBe(403);

    const saved = await api.request("http://localhost/api/v1/staff/pitches/pitch_show/decision", {
      method: "PUT",
      headers: { "content-type": "application/json", "x-api-key": "wak_staff" },
      body: JSON.stringify({ score: 4, decision: "greenlit", tosCompliant: true, comment: "Ready" }),
    });
    expect(saved.status).toBe(200);
    const greenlit = await api.request("http://localhost/api/v1/staff/pitches/pitch_show", {
      headers: { "x-api-key": "wak_staff" },
    });
    await expect(greenlit.json()).resolves.toMatchObject({
      eligible: true,
      summary: { count: 1, scoreSum: 5 },
      decision: { score: 4, decision: "greenlit" },
    });

    const blocked = await api.request("http://localhost/api/v1/staff/pitches/pitch_show/decision", {
      method: "PUT",
      headers: { "content-type": "application/json", "x-api-key": "wak_staff" },
      body: JSON.stringify({ score: 4, decision: "greenlit", tosCompliant: false }),
    });
    await expect(blocked.json()).resolves.toMatchObject({ eligible: false, summary: { count: 1, scoreSum: 5 } });
    expect(ratings).toEqual([{ pitchId: "pitch_show", score: 5 }]);
  });
});