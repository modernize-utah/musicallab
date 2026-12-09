import { PERK_TYPES, type PerkType } from "@/lib/campaign";
import { FULFILLMENTS, type Fulfillment } from "@/lib/plan";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { assertDemoReady, assertProviders, paidCents, type CampaignRecord, type CampaignRepository, type Contribution, type PackageRecord, type PerkGrant } from "@/server/planning/campaign-service";
import { withScope } from "@/server/db/scoped";
import { ValidationError } from "@/server/tenancy/errors";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const publicCampaign = { type: "public-campaign" as const };
const slow = { maxWait: 15_000, timeout: 30_000 };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function number(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function fulfillmentOf(value: unknown): Fulfillment {
  if (typeof value === "string" && FULFILLMENTS.includes(value as Fulfillment)) {
    return value as Fulfillment;
  }
  throw new Error("Unknown fulfillment");
}

function perkOf(value: unknown): PerkType {
  if (typeof value === "string" && PERK_TYPES.includes(value as PerkType)) {
    return value as PerkType;
  }
  throw new Error("Unknown perk");
}

function campaignOf(row: Record<string, unknown>): CampaignRecord {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    goalCents: number(row.goalCents),
    story: text(row.story),
    status: row.status === "published" ? "published" : "draft",
    providersConfirmed: row.providersConfirmed === true,
    publishedAt: row.publishedAt instanceof Date ? row.publishedAt.toISOString() : null,
  };
}

function contributionOf(row: Record<string, unknown>): Contribution {
  return {
    id: text(row.id),
    campaignId: text(row.campaignId),
    packageId: text(row.packageId),
    userId: typeof row.userId === "string" ? row.userId : null,
    amountCents: number(row.amountCents),
    status: row.status === "paid" ? "paid" : "pledged",
    zeffyReference: text(row.zeffyReference),
  };
}

export function campaignRepository(): CampaignRepository {
  return {
    async read(projectId) {
      return withScope(scope, async (db) => {
        const project = await db.labProject.findFirst({ where: { id: projectId } });
        const plan = await db.labPlan.findFirst({ where: { projectId } });
        const needs = await db.labNeed.findMany({ where: { projectId } });
        const funding = await db.labMilestone.findFirst({ where: { projectId, kind: "funding" } });
        const campaign = await db.labCampaign.findFirst({ where: { projectId } });
        const packages = campaign ? await db.labPackage.findMany({ where: { campaignId: text(campaign.id) } }) : [];
        const perks = packages.length ? await db.labPackagePerk.findMany({ where: { packageId: { in: packages.map((pkg) => text(pkg.id)) } } }) : [];
        const contributions = campaign ? await db.labContribution.findMany({ where: { campaignId: text(campaign.id) } }) : [];
        const packageRecords: PackageRecord[] = packages
          .map((pkg) => ({
            id: text(pkg.id),
            campaignId: text(pkg.campaignId),
            name: text(pkg.name),
            priceCents: number(pkg.priceCents),
            inventory: number(pkg.inventory),
            position: number(pkg.position),
            perks: perks
              .filter((perk) => text(perk.packageId) === text(pkg.id))
              .map((perk): PerkGrant => ({ id: text(perk.id), perkType: perkOf(perk.perkType), quantity: number(perk.quantity) })),
          }))
          .sort((a, b) => a.position - b.position);
        return {
          project: project
            ? {
                id: text(project.id),
                title: text(project.title),
                slug: text(project.slug),
                workflowPhase: text(project.workflowPhase),
                catalogStatus: text(project.catalogStatus),
              }
            : null,
          planGoalCents: plan ? number(plan.cashGoalCents) : null,
          needs: needs.map((need) => ({
            fulfillment: fulfillmentOf(need.fulfillment),
            providerUserId: typeof need.providerUserId === "string" ? need.providerUserId : null,
          })),
          funding: funding ? { id: text(funding.id), status: funding.status === "reached" ? "reached" : "pending" } : null,
          campaign: campaign ? campaignOf(campaign) : null,
          packages: packageRecords,
          contributions: contributions.map(contributionOf),
        };
      });
    },
    async saveCampaign(campaign) {
      await withScope(scope, async (db) => {
        const existing = await db.labCampaign.findFirst({ where: { projectId: campaign.projectId } });
        const data = {
          goalCents: campaign.goalCents,
          story: campaign.story,
          status: campaign.status,
          providersConfirmed: campaign.providersConfirmed,
          publishedAt: campaign.publishedAt ? new Date(campaign.publishedAt) : null,
        };
        if (!existing) {
          await db.labCampaign.create({
            data: { id: campaign.id, tenantId: PLATFORM_TENANT_ID, projectId: campaign.projectId, ...data },
          });
          return;
        }
        await db.labCampaign.updateMany({ where: { projectId: campaign.projectId }, data });
      });
    },
    async savePackage(pkg) {
      await withScope(scope, async (db) => {
        await db.labPackage.create({
          data: {
            id: pkg.id,
            tenantId: PLATFORM_TENANT_ID,
            campaignId: pkg.campaignId,
            name: pkg.name,
            priceCents: pkg.priceCents,
            inventory: pkg.inventory,
            position: pkg.position,
          },
        });
        for (const perk of pkg.perks) {
          await db.labPackagePerk.create({
            data: {
              id: perk.id,
              tenantId: PLATFORM_TENANT_ID,
              packageId: pkg.id,
              perkType: perk.perkType,
              quantity: perk.quantity,
            },
          });
        }
      });
    },
    async saveContribution(row) {
      await withScope(scope, async (db) => {
        await db.labContribution.create({
          data: {
            id: row.id,
            tenantId: PLATFORM_TENANT_ID,
            campaignId: row.campaignId,
            packageId: row.packageId,
            userId: row.userId,
            amountCents: row.amountCents,
            status: row.status,
            zeffyReference: row.zeffyReference,
          },
        });
      });
    },
    async confirm(projectId) {
      await withScope(scope, async (db) => {
        const needs = await db.labNeed.findMany({ where: { projectId } });
        assertProviders(
          needs.map((need) => ({
            fulfillment: text(need.fulfillment),
            providerUserId: typeof need.providerUserId === "string" ? need.providerUserId : null,
          })),
        );
        const campaign = await db.labCampaign.findFirst({ where: { projectId } });
        if (!campaign) {
          throw new ValidationError("Publish the campaign before confirming providers");
        }
        await db.labCampaign.updateMany({ where: { projectId }, data: { providersConfirmed: true } });
      });
    },
    async applyDemo(projectId) {
      return withScope(
        scope,
        async (db) => {
          const project = await db.labProject.findFirst({ where: { id: projectId } });
          const campaign = await db.labCampaign.findFirst({ where: { projectId } });
          const contributions = campaign ? await db.labContribution.findMany({ where: { campaignId: text(campaign.id) } }) : [];
          const funding = await db.labMilestone.findFirst({ where: { projectId, kind: "funding" } });
          assertDemoReady({
            providersConfirmed: campaign?.providersConfirmed === true,
            paidCents: paidCents(contributions.map((row) => ({ status: text(row.status), amountCents: number(row.amountCents) }))),
            goalCents: campaign ? number(campaign.goalCents) : 0,
            funding: Boolean(funding),
          });
          await db.labMilestone.updateMany({ where: { id: text(funding?.id), kind: "funding" }, data: { status: "reached" } });
          await db.labProject.updateMany({ where: { id: projectId }, data: { workflowPhase: "demo_creation" } });
          return { workflowPhase: "demo_creation", catalogStatus: text(project?.catalogStatus) };
        },
        slow,
      );
    },
    async publicView(slug) {
      const project = await withScope(scope, async (db) => db.labProject.findFirst({ where: { slug } }));
      if (!project) {
        return null;
      }
      return withScope(publicCampaign, async (db) => {
        const campaign = await db.labCampaign.findFirst({ where: { projectId: text(project.id) } });
        if (!campaign) {
          return null;
        }
        const packages = await db.labPackage.findMany({ where: { campaignId: text(campaign.id) } });
        const perks = packages.length
          ? await db.labPackagePerk.findMany({ where: { packageId: { in: packages.map((pkg) => text(pkg.id)) } } })
          : [];
        const contributions = await db.labContribution.findMany({ where: { campaignId: text(campaign.id) } });
        return {
          title: text(project.title),
          slug,
          story: text(campaign.story),
          goalCents: number(campaign.goalCents),
          paidCents: contributions.reduce((sum, row) => sum + number(row.amountCents), 0),
          packages: packages
            .map((pkg) => ({
              id: text(pkg.id),
              name: text(pkg.name),
              priceCents: number(pkg.priceCents),
              inventory: number(pkg.inventory),
              position: number(pkg.position),
              perks: perks
                .filter((perk) => text(perk.packageId) === text(pkg.id))
                .map((perk) => ({ perkType: perkOf(perk.perkType), quantity: number(perk.quantity) })),
            }))
            .sort((a, b) => a.position - b.position)
            .map(({ position: _position, ...pkg }) => pkg),
        };
      });
    },
    async publishedOffer(slug, packageId) {
      const project = await withScope(scope, async (db) => db.labProject.findFirst({ where: { slug } }));
      if (!project) {
        return null;
      }
      return withScope(publicCampaign, async (db) => {
        const campaign = await db.labCampaign.findFirst({ where: { projectId: text(project.id) } });
        if (!campaign) {
          return null;
        }
        const pkg = await db.labPackage.findFirst({ where: { id: packageId, campaignId: text(campaign.id) } });
        if (!pkg) {
          return null;
        }
        return { campaignId: text(campaign.id), priceCents: number(pkg.priceCents) };
      });
    },
    async contribution(id) {
      return withScope(scope, async (db) => {
        const row = await db.labContribution.findFirst({ where: { id } });
        if (!row) {
          return null;
        }
        const pkg = await db.labPackage.findFirst({ where: { id: text(row.packageId) } });
        const paid = await db.labContribution.findMany({ where: { packageId: text(row.packageId), status: "paid" } });
        return { ...contributionOf(row), inventory: pkg ? number(pkg.inventory) : 0, paidCount: paid.length };
      });
    },
    async markPaid(id, reference) {
      await withScope(scope, async (db) => {
        const row = await db.labContribution.findFirst({ where: { id } });
        if (!row) {
          return;
        }
        if (text(row.status) !== "paid") {
          const pkg = await db.labPackage.findFirst({ where: { id: text(row.packageId) } });
          const paid = await db.labContribution.findMany({ where: { packageId: text(row.packageId), status: "paid" } });
          if (paid.length >= (pkg ? number(pkg.inventory) : 0)) {
            throw new ValidationError("That package is full");
          }
        }
        await db.labContribution.updateMany({ where: { id }, data: { status: "paid", zeffyReference: reference } });
      });
    },
  };
}
