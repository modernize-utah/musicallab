import { randomBytes } from "node:crypto";
import type { RatingSummary } from "@/lib/pitch-rating";
import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type { RatingSummary };

export type RatingPitch = {
  id: string;
  tenantId: string;
  ownerUserId: string;
  status: "draft" | "published";
};

export type StoredRating = {
  id: string;
  pitchId: string;
  userId: string;
  score: number;
  updatedAt: string;
};

export type RatingThresholds = {
  minRatings: number;
  minAverage: number;
};

export type RatingRepository = {
  membership(userId: string): Promise<{ role: string } | null>;
  pitch(id: string): Promise<RatingPitch | null>;
  pitchBySlug(slug: string): Promise<RatingPitch | null>;
  scores(pitchId: string): Promise<StoredRating[]>;
  save(rating: StoredRating): Promise<void>;
  thresholds(): Promise<RatingThresholds>;
  saveThresholds(next: RatingThresholds): Promise<void>;
};

export type RatingService = {
  rate(actor: Actor, pitchId: string, score: number): Promise<RatingSummary>;
  summary(pitchId: string, userId?: string | null): Promise<RatingSummary>;
  presentation(slug: string, userId: string | null): Promise<{ pitchId: string; role: "visitor" | "rater" | "author"; summary: RatingSummary } | null>;
  updateThresholds(actor: Actor, next: RatingThresholds): Promise<RatingThresholds>;
  getThresholds(actor: Actor): Promise<RatingThresholds>;
};

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

function assertScore(score: number) {
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new ValidationError("A rating is a whole number from 1 to 5");
  }
}

export function averageDisplay(scoreSum: number, count: number) {
  if (count === 0) {
    return "0.0";
  }
  const tenths = Math.round((scoreSum * 10) / count);
  return (tenths / 10).toFixed(1);
}

export function summarize(scores: number[], thresholds: RatingThresholds, viewerScore: number | null): RatingSummary {
  const count = scores.length;
  const scoreSum = scores.reduce((total, score) => total + score, 0);
  return {
    count,
    scoreSum,
    averageDisplay: averageDisplay(scoreSum, count),
    eligibleCount: count >= thresholds.minRatings,
    eligibleAverage: scoreSum > thresholds.minAverage * count,
    minRatings: thresholds.minRatings,
    minAverage: thresholds.minAverage,
    viewerScore,
  };
}

function blank(thresholds: RatingThresholds): RatingSummary {
  return summarize([], thresholds, null);
}

async function accessOf(actor: Actor, repository: RatingRepository) {
  if (actor.method === "api-key") {
    if (actor.tenantId !== PLATFORM_TENANT_ID) {
      throw new TenantScopeError("platform membership required");
    }
    return { role: "staff" as const, userId: actor.userId };
  }
  if (!actor.userId) {
    throw new TenantScopeError("platform membership required");
  }
  const membership = await repository.membership(actor.userId);
  if (!membership || (membership.role !== "member" && membership.role !== "staff")) {
    throw new TenantScopeError("platform membership required");
  }
  return { role: membership.role === "staff" ? ("staff" as const) : ("member" as const), userId: actor.userId };
}

export function createRatingService(repository: RatingRepository): RatingService {
  return {
    async rate(actor, pitchId, score) {
      assertScore(score);
      const access = await accessOf(actor, repository);
      if (!access.userId) {
        throw new ValidationError("A platform member is required");
      }
      const pitch = await repository.pitch(pitchId);
      if (!pitch || pitch.tenantId !== PLATFORM_TENANT_ID) {
        throw new ValidationError("Pitch was not found");
      }
      if (pitch.status !== "published") {
        throw new ValidationError("Only a published pitch can be rated");
      }
      if (pitch.ownerUserId === access.userId) {
        throw new ValidationError("You cannot rate your own pitch");
      }
      const existing = (await repository.scores(pitchId)).find((row) => row.userId === access.userId);
      await repository.save({
        id: existing?.id ?? createId("rating"),
        pitchId,
        userId: access.userId,
        score,
        updatedAt: new Date().toISOString(),
      });
      return this.summary(pitchId, access.userId);
    },
    async summary(pitchId, userId) {
      const thresholds = await repository.thresholds();
      const pitch = await repository.pitch(pitchId);
      if (!pitch || pitch.tenantId !== PLATFORM_TENANT_ID || pitch.status !== "published") {
        return blank(thresholds);
      }
      const rows = await repository.scores(pitchId);
      const viewer = rows.find((row) => row.userId === userId);
      return summarize(rows.map((row) => row.score), thresholds, viewer?.score ?? null);
    },
    async presentation(slug, userId) {
      const pitch = await repository.pitchBySlug(slug);
      if (!pitch || pitch.status !== "published" || pitch.tenantId !== PLATFORM_TENANT_ID) {
        return null;
      }
      const summary = await this.summary(pitch.id, userId);
      const role = !userId ? "visitor" : userId === pitch.ownerUserId ? "author" : "rater";
      return { pitchId: pitch.id, role, summary };
    },
    async updateThresholds(actor, next) {
      const access = await accessOf(actor, repository);
      if (access.role !== "staff") {
        throw new TenantScopeError("staff required");
      }
      if (!Number.isInteger(next.minRatings) || next.minRatings < 1) {
        throw new ValidationError("The rating count minimum is at least 1");
      }
      if (!Number.isInteger(next.minAverage) || next.minAverage < 1 || next.minAverage > 5) {
        throw new ValidationError("The average minimum is a whole number from 1 to 5");
      }
      await repository.saveThresholds(next);
      return next;
    },
    async getThresholds(actor) {
      const access = await accessOf(actor, repository);
      if (access.role !== "staff") {
        throw new TenantScopeError("staff required");
      }
      return repository.thresholds();
    },
  };
}
