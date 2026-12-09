import { randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PERK_TYPES, type PerkType } from "@/lib/campaign";
import type { Fulfillment } from "@/lib/plan";
import type { ScriptGate } from "@/server/script/access";
import type { PlatformService } from "@/server/platform/platform-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type PerkGrant = { id: string; perkType: PerkType; quantity: number };

export type PackageRecord = {
  id: string;
  campaignId: string;
  name: string;
  priceCents: number;
  inventory: number;
  position: number;
  perks: PerkGrant[];
};

export type CampaignRecord = {
  id: string;
  projectId: string;
  goalCents: number;
  story: string;
  status: "draft" | "published";
  providersConfirmed: boolean;
  publishedAt: string | null;
};

export type Contribution = {
  id: string;
  campaignId: string;
  packageId: string;
  userId: string | null;
  amountCents: number;
  status: "pledged" | "paid";
  zeffyReference: string;
};

export type PublicCampaign = {
  title: string;
  slug: string;
  story: string;
  goalCents: number;
  paidCents: number;
  packages: Array<{ id: string; name: string; priceCents: number; inventory: number; perks: Array<{ perkType: PerkType; quantity: number }> }>;
};

export type CampaignRepository = {
  read(projectId: string): Promise<{
    project: { id: string; title: string; slug: string; workflowPhase: string; catalogStatus: string } | null;
    planGoalCents: number | null;
    needs: Array<{ fulfillment: Fulfillment; providerUserId: string | null }>;
    funding: { id: string; status: "pending" | "reached" } | null;
    campaign: CampaignRecord | null;
    packages: PackageRecord[];
    contributions: Contribution[];
  }>;
  saveCampaign(campaign: CampaignRecord): Promise<void>;
  savePackage(pkg: PackageRecord): Promise<void>;
  saveContribution(row: Contribution): Promise<void>;
  confirm(projectId: string): Promise<void>;
  applyDemo(projectId: string): Promise<{ workflowPhase: string; catalogStatus: string }>;
  publicView(slug: string): Promise<PublicCampaign | null>;
  publishedOffer(slug: string, packageId: string): Promise<{ campaignId: string; priceCents: number } | null>;
  contribution(id: string): Promise<(Contribution & { inventory: number; paidCount: number }) | null>;
  markPaid(id: string, reference: string): Promise<void>;
};

export type CampaignView = {
  canManage: boolean;
  canReconcile: boolean;
  canOpenDemo: boolean;
  providersReady: boolean;
  workflowPhase: string;
  catalogStatus: string;
  campaign: CampaignRecord | null;
  packages: PackageRecord[];
  paidCents: number;
  pledged: Array<{ id: string; packageId: string; amountCents: number; status: "pledged" | "paid" }>;
};

export type CampaignService = {
  getCampaign(actor: Actor, projectId: string): Promise<CampaignView | null>;
  saveStory(actor: Actor, projectId: string, story: string): Promise<CampaignView | null>;
  addPackage(actor: Actor, projectId: string, input: { name?: string; priceCents?: number; inventory?: number; perks?: Array<{ type?: string; quantity?: number }> }): Promise<PackageRecord | null>;
  publish(actor: Actor, projectId: string): Promise<CampaignView | null>;
  confirmProviders(actor: Actor, projectId: string): Promise<CampaignView | null>;
  openDemoCreation(actor: Actor, projectId: string): Promise<CampaignView | null>;
  pledge(actor: Actor, slug: string, packageId: string): Promise<Contribution | null>;
  recordPaid(actor: Actor, contributionId: string, reference: string): Promise<Contribution | null>;
  getPublic(slug: string): Promise<PublicCampaign | null>;
};

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

export function assertProviders(needs: Array<{ fulfillment: string; providerUserId: string | null }>) {
  if (needs.some((need) => need.fulfillment !== "owner" && !need.providerUserId)) {
    throw new ValidationError("Assign a provider before confirming");
  }
}

export function assertDemoReady(input: { providersConfirmed: boolean; paidCents: number; goalCents: number; funding: boolean }) {
  if (!input.providersConfirmed || input.paidCents < input.goalCents) {
    throw new ValidationError("Funds and providers are not in place");
  }
  if (!input.funding) {
    throw new ValidationError("Add a funding milestone");
  }
}

export function paidCents(rows: Array<{ status: string; amountCents: number }>) {
  return rows.reduce((sum, row) => sum + (row.status === "paid" ? row.amountCents : 0), 0);
}

function perksOf(input: Array<{ type?: string; quantity?: number }> | undefined): Array<{ perkType: PerkType; quantity: number }> {
  if (!input?.length) {
    throw new ValidationError("Add a perk");
  }
  const seen = new Set<string>();
  return input.map((perk) => {
    if (!PERK_TYPES.includes(perk.type as PerkType) || seen.has(perk.type ?? "")) {
      throw new ValidationError("That perk is not offered");
    }
    seen.add(perk.type ?? "");
    if (!Number.isInteger(perk.quantity) || (perk.quantity ?? 0) < 1) {
      throw new ValidationError("Enter a quantity");
    }
    return { perkType: perk.type as PerkType, quantity: perk.quantity ?? 0 };
  });
}

export function createCampaignService(
  repository: CampaignRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  requireStaff: PlatformService["requireStaff"],
): CampaignService {
  async function isStaff(actor: Actor) {
    try {
      await requireStaff(actor);
      return true;
    } catch (error) {
      if (error instanceof TenantScopeError) {
        return false;
      }
      throw error;
    }
  }

  async function manager(actor: Actor, projectId: string) {
    const open = await gate.open(actor, projectId);
    if (!open) {
      return null;
    }
    if (!actor.userId) {
      throw new TenantScopeError("You cannot change this project");
    }
    const roles = (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
    if (!roles.includes("project_manager")) {
      throw new TenantScopeError("You cannot change this project");
    }
    return true;
  }

  async function present(actor: Actor, projectId: string): Promise<CampaignView | null> {
    const open = await gate.open(actor, projectId);
    if (!open) {
      return null;
    }
    const snapshot = await repository.read(projectId);
    if (!snapshot.project) {
      return null;
    }
    const raised = paidCents(snapshot.contributions);
    const ready = snapshot.needs.every((need) => need.fulfillment === "owner" || need.providerUserId);
    const confirmed = snapshot.campaign?.providersConfirmed ?? false;
    const goal = snapshot.campaign?.goalCents ?? 0;
    let canManage = false;
    if (actor.userId) {
      const roles = (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
      canManage = roles.includes("project_manager");
    }
    const reconcile = await isStaff(actor);
    return {
      canManage,
      canReconcile: reconcile,
      providersReady: ready,
      canOpenDemo: confirmed && raised >= goal && Boolean(snapshot.funding),
      workflowPhase: snapshot.project.workflowPhase,
      catalogStatus: snapshot.project.catalogStatus,
      campaign: snapshot.campaign,
      packages: snapshot.packages,
      paidCents: raised,
      pledged: reconcile ? snapshot.contributions.map(({ id, packageId, amountCents, status }) => ({ id, packageId, amountCents, status })) : [],
    };
  }

  async function ensureCampaign(projectId: string, story?: string) {
    const snapshot = await repository.read(projectId);
    if (!snapshot.project) {
      return null;
    }
    if (snapshot.campaign) {
      if (story !== undefined && story !== snapshot.campaign.story) {
        await repository.saveCampaign({ ...snapshot.campaign, story });
      }
      return repository.read(projectId);
    }
    const campaign: CampaignRecord = {
      id: createId("camp"),
      projectId,
      goalCents: 0,
      story: story ?? "",
      status: "draft",
      providersConfirmed: false,
      publishedAt: null,
    };
    await repository.saveCampaign(campaign);
    return repository.read(projectId);
  }

  return {
    getCampaign(actor, projectId) {
      return present(actor, projectId);
    },
    async saveStory(actor, projectId, story) {
      if (!(await manager(actor, projectId))) {
        return null;
      }
      await ensureCampaign(projectId, story.trim());
      return present(actor, projectId);
    },
    async addPackage(actor, projectId, input) {
      if (!(await manager(actor, projectId))) {
        return null;
      }
      const name = (input.name ?? "").trim();
      if (!name || name.length > 140) {
        throw new ValidationError("Enter a package name");
      }
      if (!Number.isInteger(input.priceCents) || (input.priceCents ?? -1) < 0) {
        throw new ValidationError("Enter a price");
      }
      if (!Number.isInteger(input.inventory) || (input.inventory ?? 0) < 1) {
        throw new ValidationError("Enter an inventory count");
      }
      const perks = perksOf(input.perks);
      const snapshot = await ensureCampaign(projectId);
      if (!snapshot?.campaign) {
        return null;
      }
      const pkg: PackageRecord = {
        id: createId("pkg"),
        campaignId: snapshot.campaign.id,
        name,
        priceCents: input.priceCents ?? 0,
        inventory: input.inventory ?? 1,
        position: snapshot.packages.length,
        perks: perks.map((perk) => ({ id: createId("perk"), ...perk })),
      };
      await repository.savePackage(pkg);
      return pkg;
    },
    async publish(actor, projectId) {
      if (!(await manager(actor, projectId))) {
        return null;
      }
      let snapshot = await repository.read(projectId);
      if (snapshot.planGoalCents === null) {
        throw new ValidationError("Write a plan before publishing");
      }
      const goalCents = snapshot.planGoalCents;
      if (!snapshot.campaign) {
        await ensureCampaign(projectId);
        snapshot = await repository.read(projectId);
      }
      if (!snapshot.campaign) {
        throw new ValidationError("Write a plan before publishing");
      }
      if (snapshot.packages.length < 1) {
        throw new ValidationError("Add a package before publishing");
      }
      if (snapshot.contributions.some((row) => row.status === "paid")) {
        throw new ValidationError("A paid contribution is already recorded");
      }
      await repository.saveCampaign({
        ...snapshot.campaign,
        goalCents,
        status: "published",
        publishedAt: snapshot.campaign.publishedAt ?? new Date().toISOString(),
      });
      return present(actor, projectId);
    },
    async confirmProviders(actor, projectId) {
      if (!(await manager(actor, projectId))) {
        return null;
      }
      const snapshot = await repository.read(projectId);
      assertProviders(snapshot.needs);
      if (!snapshot.campaign) {
        throw new ValidationError("Publish the campaign before confirming providers");
      }
      await repository.confirm(projectId);
      return present(actor, projectId);
    },
    async openDemoCreation(actor, projectId) {
      if (!(await manager(actor, projectId))) {
        return null;
      }
      await repository.applyDemo(projectId);
      return present(actor, projectId);
    },
    async pledge(actor, slug, packageId) {
      if (!actor.userId) {
        throw new TenantScopeError("You cannot change this project");
      }
      const offer = await repository.publishedOffer(slug, packageId);
      if (!offer) {
        return null;
      }
      const row: Contribution = {
        id: createId("contrib"),
        campaignId: offer.campaignId,
        packageId,
        userId: actor.userId,
        amountCents: offer.priceCents,
        status: "pledged",
        zeffyReference: "",
      };
      await repository.saveContribution(row);
      return row;
    },
    async recordPaid(actor, contributionId, reference) {
      await requireStaff(actor);
      const cleaned = reference.trim();
      if (!cleaned) {
        throw new ValidationError("Enter a reference");
      }
      const current = await repository.contribution(contributionId);
      if (!current) {
        return null;
      }
      if (current.status !== "paid" && current.paidCount >= current.inventory) {
        throw new ValidationError("That package is full");
      }
      await repository.markPaid(contributionId, cleaned);
      return { ...current, status: "paid", zeffyReference: cleaned };
    },
    getPublic(slug) {
      return repository.publicView(slug);
    },
  };
}
