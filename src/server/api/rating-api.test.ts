import { createTestApi } from "@/test/api";
import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createRatingService, type RatingRepository, type StoredRating } from "@/server/pitches/rating-service";

function app() {
  const ratings: StoredRating[] = [];
  const repository: RatingRepository = {
    async membership(userId) {
      if (userId === "user_author" || userId === "user_a" || userId === "user_b") return { role: "member" };
      return null;
    },
    async pitch(id) {
      if (id !== "pitch_show") return null;
      return { id, tenantId: PLATFORM_TENANT_ID, ownerUserId: "user_author", status: "published" };
    },
    async pitchBySlug() {
      return null;
    },
    async scores(pitchId) {
      return ratings.filter((row) => row.pitchId === pitchId);
    },
    async save(rating) {
      const index = ratings.findIndex((row) => row.pitchId === rating.pitchId && row.userId === rating.userId);
      if (index >= 0) ratings[index] = rating;
      else ratings.push(rating);
    },
    async thresholds() {
      return { minRatings: 100, minAverage: 4 };
    },
    async saveThresholds() {},
  };
  const actors = new Map<string, Actor>([
    ["wak_a", { tenantId: PLATFORM_TENANT_ID, userId: "user_a", email: null, method: "session" }],
    ["wak_b", { tenantId: PLATFORM_TENANT_ID, userId: "user_b", email: null, method: "session" }],
    ["wak_author", { tenantId: PLATFORM_TENANT_ID, userId: "user_author", email: null, method: "session" }],
    ["wak_school", { tenantId: "tenant_school", userId: null, email: null, method: "api-key" }],
  ]);
  return createTestApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    ratings: createRatingService(repository),
  });
}

async function rate(api: ReturnType<typeof app>, key: string, score: number) {
  return api.request("http://localhost/api/v1/pitches/pitch_show/rating", {
    method: "PUT",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: JSON.stringify({ score }),
  });
}

describe("rating API", () => {
  it("counts two members once each, replaces a repeat score, and refuses the owner and a producer", async () => {
    const api = app();
    expect((await rate(api, "wak_a", 5)).status).toBe(200);
    expect((await rate(api, "wak_b", 3)).status).toBe(200);
    const first = await api.request("http://localhost/api/v1/pitches/pitch_show/rating-summary");
    expect(first.status).toBe(200);
    await expect(first.json()).resolves.toMatchObject({ summary: { count: 2, scoreSum: 8 } });

    expect((await rate(api, "wak_a", 1)).status).toBe(200);
    const replaced = await api.request("http://localhost/api/v1/pitches/pitch_show/rating-summary");
    await expect(replaced.json()).resolves.toMatchObject({ summary: { count: 2, scoreSum: 4 } });

    expect((await rate(api, "wak_author", 5)).status).toBe(400);
    expect((await rate(api, "wak_school", 5)).status).toBe(403);
  });
});
