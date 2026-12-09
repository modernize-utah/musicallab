import { FULFILLMENTS, MILESTONE_KINDS, NEED_CATEGORIES, type Fulfillment, type MilestoneKind, type NeedCategory } from "@/lib/plan";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createId, withScope } from "@/server/db/scoped";
import type { Milestone, NeedLine, PlanRecord, PlanRepository, SkillProfile } from "@/server/planning/plan-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const slow = { maxWait: 15_000, timeout: 30_000 };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function number(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function categoryOf(value: unknown): NeedCategory {
  if (typeof value === "string" && NEED_CATEGORIES.includes(value as NeedCategory)) {
    return value as NeedCategory;
  }
  throw new Error("Unknown need category");
}

function fulfillmentOf(value: unknown): Fulfillment {
  if (typeof value === "string" && FULFILLMENTS.includes(value as Fulfillment)) {
    return value as Fulfillment;
  }
  throw new Error("Unknown fulfillment");
}

function kindOf(value: unknown): MilestoneKind {
  if (typeof value === "string" && MILESTONE_KINDS.includes(value as MilestoneKind)) {
    return value as MilestoneKind;
  }
  throw new Error("Unknown milestone");
}

function dateText(value: unknown) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return typeof value === "string" && value ? value.slice(0, 10) : null;
}

function needOf(row: Record<string, unknown>): NeedLine {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    category: categoryOf(row.category),
    title: text(row.title),
    description: text(row.description),
    fulfillment: fulfillmentOf(row.fulfillment),
    quantity: number(row.quantity),
    unit: text(row.unit),
    rateCents: number(row.rateCents),
    countsAsCash: row.countsAsCash === true,
    providerUserId: typeof row.providerUserId === "string" ? row.providerUserId : null,
  };
}

function planOf(row: Record<string, unknown>): PlanRecord {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    summary: text(row.summary),
    cashGoalCents: number(row.cashGoalCents),
  };
}

function milestoneOf(row: Record<string, unknown>): Milestone {
  const status = row.status === "reached" ? "reached" : "pending";
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    kind: kindOf(row.kind),
    title: text(row.title),
    position: number(row.position),
    targetOn: dateText(row.targetOn),
    status,
  };
}

export function planRepository(): PlanRepository {
  return {
    async read(projectId) {
      return withScope(scope, async (db) => {
        const plan = await db.labPlan.findFirst({ where: { projectId } });
        const needs = await db.labNeed.findMany({ where: { projectId } });
        const milestones = await db.labMilestone.findMany({ where: { projectId } });
        const roles = await db.labProjectRole.findMany({ where: { projectId, role: "service_provider" } });
        return {
          plan: plan ? planOf(plan) : null,
          needs: needs.map(needOf),
          milestones: milestones.map(milestoneOf).sort((a, b) => a.position - b.position),
          providerUserIds: roles.map((role) => text(role.userId)).filter(Boolean),
        };
      });
    },
    async saveNeeds(projectId, plan, needs, providers) {
      await withScope(
        scope,
        async (db) => {
          const existing = await db.labPlan.findFirst({ where: { projectId } });
          if (!existing) {
            await db.labPlan.create({
              data: {
                id: plan.id,
                tenantId: PLATFORM_TENANT_ID,
                projectId,
                summary: plan.summary,
                cashGoalCents: plan.cashGoalCents,
              },
            });
          } else {
            await db.labPlan.updateMany({
              where: { projectId },
              data: { summary: plan.summary, cashGoalCents: plan.cashGoalCents },
            });
          }
          await db.labNeed.deleteMany({ where: { projectId } });
          for (const need of needs) {
            await db.labNeed.create({
              data: {
                id: need.id,
                tenantId: PLATFORM_TENANT_ID,
                projectId,
                category: need.category,
                title: need.title,
                description: need.description,
                fulfillment: need.fulfillment,
                quantity: need.quantity,
                unit: need.unit,
                rateCents: need.rateCents,
                countsAsCash: need.countsAsCash,
                providerUserId: need.providerUserId,
              },
            });
          }
          const roles = await db.labProjectRole.findMany({ where: { projectId, role: "service_provider" } });
          for (const role of roles) {
            if (!providers.includes(text(role.userId))) {
              await db.labProjectRole.deleteMany({ where: { id: text(role.id), role: "service_provider" } });
            }
          }
          const remaining = new Set(roles.map((role) => text(role.userId)).filter((userId) => providers.includes(userId)));
          for (const userId of providers) {
            if (remaining.has(userId)) {
              continue;
            }
            await db.labProjectRole.create({
              data: {
                id: createId("lab_role"),
                tenantId: PLATFORM_TENANT_ID,
                projectId,
                userId,
                role: "service_provider",
              },
            });
          }
        },
        slow,
      );
    },
    async saveMilestone(milestone) {
      await withScope(scope, async (db) => {
        await db.labMilestone.create({
          data: {
            id: milestone.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: milestone.projectId,
            kind: milestone.kind,
            title: milestone.title,
            position: milestone.position,
            targetOn: milestone.targetOn ? new Date(`${milestone.targetOn}T00:00:00.000Z`) : null,
            status: "pending",
          },
        });
      });
    },
    async skill(userId) {
      const row = await withScope(scope, async (db) => db.labSkillProfile.findFirst({ where: { userId } }));
      if (!row) {
        return null;
      }
      const skills = Array.isArray(row.skills) ? row.skills.filter((skill): skill is string => typeof skill === "string") : [];
      const profile: SkillProfile = {
        userId: text(row.userId),
        skills,
        availability: text(row.availability),
        hourlyRateCents: typeof row.hourlyRateCents === "number" ? row.hourlyRateCents : null,
      };
      return profile;
    },
    async saveSkill(profile) {
      await withScope(scope, async (db) => {
        const existing = await db.labSkillProfile.findFirst({ where: { userId: profile.userId } });
        const data = {
          skills: profile.skills,
          availability: profile.availability,
          hourlyRateCents: profile.hourlyRateCents,
        };
        if (!existing) {
          await db.labSkillProfile.create({
            data: { userId: profile.userId, tenantId: PLATFORM_TENANT_ID, ...data },
          });
          return;
        }
        await db.labSkillProfile.updateMany({ where: { userId: profile.userId }, data });
      });
    },
  };
}
