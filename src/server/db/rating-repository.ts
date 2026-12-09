import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { RatingPitch, RatingRepository, RatingThresholds, StoredRating } from "@/server/pitches/rating-service";

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function pitchOf(row: Record<string, unknown> | null): RatingPitch | null {
  if (!row) {
    return null;
  }
  return {
    id: text(row.id),
    tenantId: text(row.tenantId) || PLATFORM_TENANT_ID,
    ownerUserId: text(row.ownerUserId),
    status: row.status === "published" ? "published" : "draft",
  };
}

export function ratingRepository(): RatingRepository {
  return {
    async membership(userId) {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.membership.findFirst({ where: { userId } }),
      );
      if (!row || typeof row.role !== "string") {
        return null;
      }
      return { role: row.role };
    },
    async pitch(id) {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitch.findFirst({ where: { id } }),
      );
      return pitchOf(row);
    },
    async pitchBySlug(slug) {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitch.findFirst({ where: { slug } }),
      );
      return pitchOf(row);
    },
    async scores(pitchId) {
      const rows = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitchRating.findMany({ where: { pitchId } }),
      );
      return rows.map((row) => ({
        id: text(row.id),
        pitchId: text(row.pitchId),
        userId: text(row.userId),
        score: typeof row.score === "number" ? row.score : 0,
        updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : text(row.updatedAt),
      }));
    },
    async save(rating: StoredRating) {
      await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
        const existing = await db.pitchRating.findFirst({ where: { pitchId: rating.pitchId, userId: rating.userId } });
        if (existing) {
          await db.pitchRating.updateMany({ where: { id: text(existing.id) }, data: { score: rating.score } });
          return;
        }
        await db.pitchRating.create({
          data: {
            id: rating.id,
            tenantId: PLATFORM_TENANT_ID,
            pitchId: rating.pitchId,
            userId: rating.userId,
            score: rating.score,
          },
        });
      });
    },
    async thresholds() {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => db.tenant.findFirst());
      const minRatings = typeof row?.pitchMinRatings === "number" ? row.pitchMinRatings : 100;
      const minAverage = typeof row?.pitchMinAverage === "number" ? row.pitchMinAverage : 4;
      return { minRatings, minAverage };
    },
    async saveThresholds(next: RatingThresholds) {
      await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
        await db.tenant.updateMany({
          data: { pitchMinRatings: next.minRatings, pitchMinAverage: next.minAverage },
        });
      });
    },
  };
}
