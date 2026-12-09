import type { VettingTargetType } from "@/lib/vetting";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createId, withScope } from "@/server/db/scoped";
import type {
  VettingApprovalRecord,
  VettingRepository,
  VettingReviewRecord,
  VettingRoundRecord,
  VettingRuleRecord,
  VettingSnapshot,
} from "@/server/vetting/vetting-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const slow = { maxWait: 15_000, timeout: 30_000 };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function targetType(value: unknown): VettingTargetType | null {
  return value === "book" || value === "song" ? value : null;
}

function ruleOf(row: Record<string, unknown>): VettingRuleRecord | null {
  const type = targetType(row.targetType);
  if (!type) return null;
  return {
    id: text(row.id),
    roundId: text(row.roundId),
    targetType: type,
    songId: typeof row.songId === "string" ? row.songId : null,
    minReviews: typeof row.minReviews === "number" ? row.minReviews : 1,
    minScore: typeof row.minScore === "number" ? row.minScore : null,
    requireComment: row.requireComment === true,
  };
}

function reviewOf(row: Record<string, unknown>): VettingReviewRecord | null {
  const type = targetType(row.targetType);
  if (!type) return null;
  return {
    id: text(row.id),
    roundId: text(row.roundId),
    targetType: type,
    songId: typeof row.songId === "string" ? row.songId : null,
    userId: text(row.userId),
    score: typeof row.score === "number" ? row.score : null,
    body: text(row.body),
  };
}

function approvalOf(row: Record<string, unknown>): VettingApprovalRecord | null {
  const type = targetType(row.targetType);
  if (!type) return null;
  return {
    id: text(row.id),
    roundId: text(row.roundId),
    targetType: type,
    songId: typeof row.songId === "string" ? row.songId : null,
    ownerApproved: row.ownerApproved === true,
    pmApproved: row.pmApproved === true,
  };
}

function roundOf(row: Record<string, unknown>): VettingRoundRecord {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    versionId: typeof row.versionId === "string" ? row.versionId : null,
    audience: row.audience === "project" ? "project" : "public",
    status: row.status === "closed" ? "closed" : "open",
  };
}

export function vettingRepository(): VettingRepository {
  return {
    async read(projectId) {
      return withScope(scope, async (db) => {
        const project = await db.labProject.findFirst({ where: { id: projectId } });
        const songs = await db.labSong.findMany({ where: { projectId } });
        const rounds = await db.labVettingRound.findMany({ where: { projectId } });
        const roundIds = rounds.map((round) => text(round.id)).filter(Boolean);
        const rules = roundIds.length ? await db.labVettingRule.findMany({ where: { roundId: { in: roundIds } } }) : [];
        const reviews = roundIds.length ? await db.labVettingReview.findMany({ where: { roundId: { in: roundIds } } }) : [];
        const approvals = roundIds.length ? await db.labVettingApproval.findMany({ where: { roundId: { in: roundIds } } }) : [];
        const open = rounds.find((round) => round.status === "open");
        const versionId = open && typeof open.versionId === "string" ? open.versionId : "";
        const contents = versionId ? await db.labSnapContent.findMany({ where: { versionId } }) : [];
        const snapshot: VettingSnapshot = {
          project: project
            ? {
                id: text(project.id),
                slug: text(project.slug),
                title: text(project.title),
                workflowPhase: text(project.workflowPhase),
                catalogStatus: text(project.catalogStatus),
              }
            : null,
          songs: songs.map((song) => ({ id: text(song.id), title: text(song.title) })).sort((a, b) => a.title.localeCompare(b.title)),
          rounds: rounds.map(roundOf),
          rules: rules.map(ruleOf).filter((rule): rule is VettingRuleRecord => rule !== null),
          reviews: reviews.map(reviewOf).filter((review): review is VettingReviewRecord => review !== null),
          approvals: approvals.map(approvalOf).filter((approval): approval is VettingApprovalRecord => approval !== null),
          lines: contents
            .map((row) => ({ position: typeof row.position === "number" ? row.position : 0, body: text(row.body) }))
            .sort((a, b) => a.position - b.position)
            .map((row) => row.body)
            .filter(Boolean),
        };
        return snapshot;
      });
    },
    async findBySlug(slug) {
      const project = await withScope(scope, async (db) => db.labProject.findFirst({ where: { slug } }));
      return project ? text(project.id) : null;
    },
    async openRound(projectId, round) {
      return withScope(
        scope,
        async (db) => {
          await db.labVettingRound.updateMany({ where: { projectId, status: "open" }, data: { status: "closed" } });
          const created = await db.labVettingRound.create({
            data: {
              id: createId("round"),
              tenantId: PLATFORM_TENANT_ID,
              projectId,
              versionId: round.versionId,
              audience: round.audience,
              status: "open",
            },
          });
          return roundOf(created);
        },
        slow,
      );
    },
    async saveRule(rule) {
      await withScope(scope, async (db) => {
        const existing = await db.labVettingRule.findFirst({
          where: { roundId: rule.roundId, targetType: rule.targetType, songId: rule.songId },
        });
        if (existing) {
          await db.labVettingRule.updateMany({
            where: { id: text(existing.id) },
            data: { minReviews: rule.minReviews, minScore: rule.minScore, requireComment: rule.requireComment },
          });
          return;
        }
        await db.labVettingRule.create({
          data: {
            id: rule.id,
            tenantId: PLATFORM_TENANT_ID,
            roundId: rule.roundId,
            targetType: rule.targetType,
            songId: rule.songId,
            minReviews: rule.minReviews,
            minScore: rule.minScore,
            requireComment: rule.requireComment,
          },
        });
      });
    },
    async saveReview(review) {
      await withScope(scope, async (db) => {
        const existing = await db.labVettingReview.findFirst({
          where: { roundId: review.roundId, targetType: review.targetType, songId: review.songId, userId: review.userId },
        });
        if (existing) {
          await db.labVettingReview.updateMany({
            where: { id: text(existing.id) },
            data: { score: review.score, body: review.body },
          });
          return;
        }
        await db.labVettingReview.create({
          data: {
            id: review.id,
            tenantId: PLATFORM_TENANT_ID,
            roundId: review.roundId,
            targetType: review.targetType,
            songId: review.songId,
            userId: review.userId,
            score: review.score,
            body: review.body,
          },
        });
      });
    },
    async saveApproval(approval) {
      await withScope(scope, async (db) => {
        const existing = await db.labVettingApproval.findFirst({
          where: { roundId: approval.roundId, targetType: approval.targetType, songId: approval.songId },
        });
        if (existing) {
          await db.labVettingApproval.updateMany({
            where: { id: text(existing.id) },
            data: { ownerApproved: approval.ownerApproved, pmApproved: approval.pmApproved },
          });
          return;
        }
        await db.labVettingApproval.create({
          data: {
            id: approval.id,
            tenantId: PLATFORM_TENANT_ID,
            roundId: approval.roundId,
            targetType: approval.targetType,
            songId: approval.songId,
            ownerApproved: approval.ownerApproved,
            pmApproved: approval.pmApproved,
          },
        });
      });
    },
    async enterBetaPrep(projectId) {
      await withScope(
        scope,
        async (db) => {
          await db.labProject.updateMany({
            where: { id: projectId },
            data: { workflowPhase: "beta_prep", catalogStatus: "in_development" },
          });
        },
        slow,
      );
    },
  };
}
