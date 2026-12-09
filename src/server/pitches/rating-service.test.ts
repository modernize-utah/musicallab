import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import {
  createRatingService,
  type RatingPitch,
  type RatingRepository,
  type RatingThresholds,
  type StoredRating,
} from "@/server/pitches/rating-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function memory(status: "draft" | "published" = "published") {
  const pitches: RatingPitch[] = [
    { id: "pitch_show", tenantId: PLATFORM_TENANT_ID, ownerUserId: "user_author", status },
  ];
  const ratings: StoredRating[] = [];
  const thresholds: RatingThresholds = { minRatings: 100, minAverage: 4 };
  const reads: string[] = [];
  const repository: RatingRepository = {
    async membership(userId) {
      if (userId === "user_staff") return { role: "staff" };
      if (userId.startsWith("user_")) return { role: "member" };
      return null;
    },
    async pitch(id) {
      return pitches.find((pitch) => pitch.id === id) ?? null;
    },
    async pitchBySlug(slug) {
      return slug === "show" ? pitches[0] ?? null : null;
    },
    async scores(pitchId) {
      reads.push(pitchId);
      return ratings.filter((row) => row.pitchId === pitchId);
    },
    async save(rating) {
      const index = ratings.findIndex((row) => row.pitchId === rating.pitchId && row.userId === rating.userId);
      if (index >= 0) {
        ratings[index] = rating;
      } else {
        ratings.push(rating);
      }
    },
    async thresholds() {
      return thresholds;
    },
    async saveThresholds(next) {
      thresholds.minRatings = next.minRatings;
      thresholds.minAverage = next.minAverage;
    },
  };
  return { repository, ratings, reads, pitches };
}

function member(userId: string): Actor {
  return { tenantId: "tenant_school", userId, email: null, method: "session" };
}

describe("rating service", () => {
  it("rejects a score outside 1 to 5 and the owner's own pitch", async () => {
    const { repository } = memory();
    const service = createRatingService(repository);
    const rater = member("user_rater");
    await expect(service.rate(rater, "pitch_show", 0)).rejects.toThrow(ValidationError);
    await expect(service.rate(rater, "pitch_show", 6)).rejects.toThrow(ValidationError);
    await expect(service.rate(rater, "pitch_show", 1.5)).rejects.toThrow(ValidationError);
    await expect(service.rate(member("user_author"), "pitch_show", 5)).rejects.toThrow(ValidationError);
  });

  it("keeps one row per member and requires the sum to pass 4 times the count", async () => {
    const { repository, ratings } = memory();
    const service = createRatingService(repository);
    for (let index = 0; index < 20; index += 1) {
      await service.rate(member(`user_${index}`), "pitch_show", 4);
    }
    expect(ratings).toHaveLength(20);
    const even = await service.summary("pitch_show");
    expect(even.eligibleAverage).toBe(false);
    expect(even.scoreSum).toBe(80);

    const replaced = await service.rate(member("user_0"), "pitch_show", 5);
    expect(ratings).toHaveLength(20);
    expect(replaced.count).toBe(20);
    expect(replaced.scoreSum).toBe(81);
    expect(replaced.eligibleAverage).toBe(true);
    expect(replaced.averageDisplay).toBe("4.1");
  });

  it("does not treat 99 ratings as enough when the minimum is 100", async () => {
    const { repository } = memory();
    const service = createRatingService(repository);
    for (let index = 0; index < 99; index += 1) {
      await service.rate(member(`user_${index}`), "pitch_show", 5);
    }
    const summary = await service.summary("pitch_show");
    expect(summary.count).toBe(99);
    expect(summary.eligibleCount).toBe(false);
    expect(summary.eligibleAverage).toBe(true);
  });

  it("returns an empty public aggregate for a draft even when rows exist", async () => {
    const { repository, reads } = memory("draft");
    repository.scores = async () => {
      reads.push("scores");
      return [{ id: "rating_1", pitchId: "pitch_show", userId: "user_0", score: 5, updatedAt: "" }];
    };
    const service = createRatingService(repository);
    const summary = await service.summary("pitch_show");
    expect(summary).toMatchObject({ count: 0, scoreSum: 0, eligibleCount: false, eligibleAverage: false });
    expect(reads).not.toContain("scores");
  });

  it("does not read ratings for a producer credential", async () => {
    const { repository, reads } = memory();
    const service = createRatingService(repository);
    const producer: Actor = { tenantId: "tenant_school", userId: null, email: null, method: "api-key" };
    await expect(service.rate(producer, "pitch_show", 5)).rejects.toThrow(TenantScopeError);
    expect(reads).toEqual([]);
  });
});
