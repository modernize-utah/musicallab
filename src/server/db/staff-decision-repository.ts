import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type {
  QueuePitch,
  StaffDecisionRepository,
  StoredDecision,
  StoredDecisionEvent,
} from "@/server/pitches/staff-decision-service";
import type { StaffDecisionName } from "@/lib/pitch-standing";

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function decisionName(value: unknown): StaffDecisionName {
  return value === "rejected" ? "rejected" : "greenlit";
}

function decisionOf(row: Record<string, unknown>): StoredDecision {
  return {
    id: text(row.id),
    pitchId: text(row.pitchId),
    staffUserId: text(row.staffUserId),
    score: typeof row.score === "number" ? row.score : 0,
    decision: decisionName(row.decision),
    tosCompliant: row.tosCompliant === true,
    comment: text(row.comment),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : text(row.updatedAt),
  };
}

function pitchOf(row: Record<string, unknown>): QueuePitch {
  return {
    id: text(row.id),
    title: text(row.title),
    ownerUserId: text(row.ownerUserId),
    status: row.status === "published" ? "published" : "draft",
  };
}

export function staffDecisionRepository(): StaffDecisionRepository {
  const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
  return {
    async pitch(id) {
      const row = await withScope(scope, async (db) => db.pitch.findFirst({ where: { id } }));
      return row ? pitchOf(row) : null;
    },
    async publishedPitches() {
      const rows = await withScope(scope, async (db) => db.pitch.findMany({ where: { status: "published" } }));
      return rows.map(pitchOf);
    },
    async decision(pitchId) {
      const row = await withScope(scope, async (db) => db.staffDecision.findFirst({ where: { pitchId } }));
      return row ? decisionOf(row) : null;
    },
    async decisions() {
      const rows = await withScope(scope, async (db) => db.staffDecision.findMany());
      return rows.map(decisionOf);
    },
    async save(decision: StoredDecision, event: StoredDecisionEvent) {
      await withScope(scope, async (db) => {
        const existing = await db.staffDecision.findFirst({ where: { pitchId: decision.pitchId } });
        if (existing) {
          await db.staffDecision.updateMany({
            where: { id: text(existing.id) },
            data: {
              staffUserId: decision.staffUserId,
              score: decision.score,
              decision: decision.decision,
              tosCompliant: decision.tosCompliant,
              comment: decision.comment,
            },
          });
        } else {
          await db.staffDecision.create({
            data: {
              id: decision.id,
              tenantId: PLATFORM_TENANT_ID,
              pitchId: decision.pitchId,
              staffUserId: decision.staffUserId,
              score: decision.score,
              decision: decision.decision,
              tosCompliant: decision.tosCompliant,
              comment: decision.comment,
            },
          });
        }
        await db.staffDecisionEvent.create({
          data: {
            id: event.id,
            tenantId: PLATFORM_TENANT_ID,
            pitchId: event.pitchId,
            staffUserId: event.staffUserId,
            score: event.score,
            decision: event.decision,
            tosCompliant: event.tosCompliant,
            comment: event.comment,
          },
        });
      });
    },
    async ratingScores() {
      const rows = await withScope(scope, async (db) => db.pitchRating.findMany());
      return rows.map((row) => ({
        pitchId: text(row.pitchId),
        score: typeof row.score === "number" ? row.score : 0,
      }));
    },
    async thresholds() {
      const row = await withScope(scope, async (db) => db.tenant.findFirst());
      return {
        minRatings: typeof row?.pitchMinRatings === "number" ? row.pitchMinRatings : 100,
        minAverage: typeof row?.pitchMinAverage === "number" ? row.pitchMinAverage : 4,
      };
    },
  };
}
