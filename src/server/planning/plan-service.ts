import { randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import {
  cashGoal,
  estimateCents,
  FULFILLMENTS,
  MILESTONE_KINDS,
  NEED_CATEGORIES,
  providerUserIds,
  type Fulfillment,
  type MilestoneKind,
  type NeedCategory,
} from "@/lib/plan";
import type { ScriptGate } from "@/server/script/access";
import type { PlatformService } from "@/server/platform/platform-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type NeedLine = {
  id: string;
  projectId: string;
  category: NeedCategory;
  title: string;
  description: string;
  fulfillment: Fulfillment;
  quantity: number;
  unit: string;
  rateCents: number;
  countsAsCash: boolean;
  providerUserId: string | null;
};

export type Milestone = {
  id: string;
  projectId: string;
  kind: MilestoneKind;
  title: string;
  position: number;
  targetOn: string | null;
  status: "pending" | "reached";
};

export type PlanRecord = {
  id: string;
  projectId: string;
  summary: string;
  cashGoalCents: number;
};

export type SkillProfile = {
  userId: string;
  skills: string[];
  availability: string;
  hourlyRateCents: number | null;
};

export type PlanSnapshot = {
  plan: PlanRecord | null;
  needs: NeedLine[];
  milestones: Milestone[];
  providerUserIds: string[];
};

export type PlanRepository = {
  read(projectId: string): Promise<PlanSnapshot>;
  saveNeeds(projectId: string, plan: PlanRecord, needs: NeedLine[], providers: string[]): Promise<void>;
  saveMilestone(milestone: Milestone): Promise<void>;
  skill(userId: string): Promise<SkillProfile | null>;
  saveSkill(profile: SkillProfile): Promise<void>;
};

export type PlanView = {
  canEdit: boolean;
  summary: string;
  cashGoalCents: number;
  estimateCents: number;
  needs: NeedLine[];
  milestones: Milestone[];
};

export type NeedInput = {
  category?: string;
  title?: string;
  description?: string;
  fulfillment?: string;
  quantity?: number;
  unit?: string;
  rateCents?: number;
  countsAsCash?: boolean;
  providerUserId?: string | null;
};

export type PlanService = {
  getPlan(actor: Actor, projectId: string): Promise<PlanView | null>;
  saveSummary(actor: Actor, projectId: string, summary: string): Promise<PlanView | null>;
  addNeed(actor: Actor, projectId: string, input: NeedInput): Promise<NeedLine | null>;
  updateNeed(actor: Actor, projectId: string, needId: string, input: NeedInput): Promise<NeedLine | null>;
  deleteNeed(actor: Actor, projectId: string, needId: string): Promise<NeedLine | null>;
  addMilestone(actor: Actor, projectId: string, input: { title?: string; kind?: string; targetOn?: string | null; status?: string }): Promise<Milestone | null>;
  getSkillProfile(actor: Actor): Promise<SkillProfile | null>;
  setSkillProfile(actor: Actor, input: { userId?: string; skills?: string[]; availability?: string; hourlyRateCents?: number | null }): Promise<SkillProfile>;
};

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

function categoryOf(value: string | undefined): NeedCategory {
  if (!NEED_CATEGORIES.includes(value as NeedCategory)) {
    throw new ValidationError("Choose a category");
  }
  return value as NeedCategory;
}

function fulfillmentOf(value: string | undefined): Fulfillment {
  if (!FULFILLMENTS.includes(value as Fulfillment)) {
    throw new ValidationError("Choose who fulfills this need");
  }
  return value as Fulfillment;
}

function kindOf(value: string | undefined): MilestoneKind {
  if (!MILESTONE_KINDS.includes(value as MilestoneKind)) {
    throw new ValidationError("Choose a milestone");
  }
  return value as MilestoneKind;
}

function normalizeNeed(input: NeedInput, current?: NeedLine): Omit<NeedLine, "id" | "projectId"> {
  const title = (input.title ?? current?.title ?? "").trim();
  if (!title || title.length > 140) {
    throw new ValidationError("Enter a title");
  }
  const quantity = input.quantity ?? current?.quantity ?? 1;
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new ValidationError("Enter a quantity");
  }
  const rateCents = input.rateCents ?? current?.rateCents ?? 0;
  if (!Number.isInteger(rateCents) || rateCents < 0) {
    throw new ValidationError("Enter a rate");
  }
  const fulfillment = fulfillmentOf(input.fulfillment ?? current?.fulfillment);
  let countsAsCash = input.countsAsCash ?? current?.countsAsCash ?? false;
  let providerUserId = input.providerUserId === undefined ? (current?.providerUserId ?? null) : input.providerUserId;
  if (typeof providerUserId === "string") {
    providerUserId = providerUserId.trim() || null;
  }
  if (fulfillment === "owner") {
    countsAsCash = false;
    providerUserId = null;
  }
  if (fulfillment === "paid") {
    countsAsCash = true;
  }
  return {
    category: categoryOf(input.category ?? current?.category),
    title,
    description: (input.description ?? current?.description ?? "").trim(),
    fulfillment,
    quantity,
    unit: (input.unit ?? current?.unit ?? "").trim(),
    rateCents,
    countsAsCash,
    providerUserId,
  };
}

function view(snapshot: PlanSnapshot, canEdit: boolean): PlanView {
  return {
    canEdit,
    summary: snapshot.plan?.summary ?? "",
    cashGoalCents: snapshot.plan?.cashGoalCents ?? cashGoal(snapshot.needs),
    estimateCents: estimateCents(snapshot.needs),
    needs: snapshot.needs,
    milestones: snapshot.milestones,
  };
}

export function createPlanService(
  repository: PlanRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  requireStaff: PlatformService["requireStaff"],
): PlanService {
  async function staff(actor: Actor) {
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

  async function access(actor: Actor, projectId: string) {
    const open = await gate.open(actor, projectId);
    if (!open) {
      return null;
    }
    const isStaff = await staff(actor);
    if (isStaff) {
      return "edit" as const;
    }
    if (!actor.userId) {
      return "read" as const;
    }
    const roles = (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
    return roles.includes("project_manager") ? ("edit" as const) : ("read" as const);
  }

  async function editor(actor: Actor, projectId: string) {
    const level = await access(actor, projectId);
    if (!level) {
      return null;
    }
    if (level !== "edit") {
      throw new TenantScopeError("You cannot change this project");
    }
    return level;
  }

  async function persist(projectId: string, summary: string, needs: NeedLine[]) {
    const snapshot = await repository.read(projectId);
    const plan: PlanRecord = {
      id: snapshot.plan?.id ?? createId("plan"),
      projectId,
      summary,
      cashGoalCents: cashGoal(needs),
    };
    await repository.saveNeeds(projectId, plan, needs, providerUserIds(needs));
    return repository.read(projectId);
  }

  return {
    async getPlan(actor, projectId) {
      const level = await access(actor, projectId);
      if (!level) {
        return null;
      }
      return view(await repository.read(projectId), level === "edit");
    },
    async saveSummary(actor, projectId, summary) {
      if (!(await editor(actor, projectId))) {
        return null;
      }
      const snapshot = await repository.read(projectId);
      const next = await persist(projectId, summary.trim(), snapshot.needs);
      return view(next, true);
    },
    async addNeed(actor, projectId, input) {
      if (!(await editor(actor, projectId))) {
        return null;
      }
      const snapshot = await repository.read(projectId);
      const need: NeedLine = { id: createId("need"), projectId, ...normalizeNeed(input) };
      await persist(projectId, snapshot.plan?.summary ?? "", [...snapshot.needs, need]);
      return need;
    },
    async updateNeed(actor, projectId, needId, input) {
      if (!(await editor(actor, projectId))) {
        return null;
      }
      const snapshot = await repository.read(projectId);
      const current = snapshot.needs.find((need) => need.id === needId);
      if (!current) {
        throw new ValidationError("That need is not in this project");
      }
      const next = { ...current, ...normalizeNeed(input, current) };
      await persist(
        projectId,
        snapshot.plan?.summary ?? "",
        snapshot.needs.map((need) => (need.id === needId ? next : need)),
      );
      return next;
    },
    async deleteNeed(actor, projectId, needId) {
      if (!(await editor(actor, projectId))) {
        return null;
      }
      const snapshot = await repository.read(projectId);
      const current = snapshot.needs.find((need) => need.id === needId);
      if (!current) {
        throw new ValidationError("That need is not in this project");
      }
      await persist(
        projectId,
        snapshot.plan?.summary ?? "",
        snapshot.needs.filter((need) => need.id !== needId),
      );
      return current;
    },
    async addMilestone(actor, projectId, input) {
      if (!(await editor(actor, projectId))) {
        return null;
      }
      const kind = kindOf(input.kind);
      const title = (input.title ?? "").trim();
      if (!title || title.length > 140) {
        throw new ValidationError("Enter a title");
      }
      const snapshot = await repository.read(projectId);
      if (kind === "funding" && snapshot.milestones.some((milestone) => milestone.kind === "funding")) {
        throw new ValidationError("A project can have one funding milestone");
      }
      const targetOn = (input.targetOn ?? "").trim();
      if (targetOn && !/^\d{4}-\d{2}-\d{2}$/.test(targetOn)) {
        throw new ValidationError("Enter a target date");
      }
      const milestone: Milestone = {
        id: createId("mile"),
        projectId,
        kind,
        title,
        position: snapshot.milestones.length,
        targetOn: targetOn || null,
        status: "pending",
      };
      await repository.saveMilestone(milestone);
      return milestone;
    },
    async getSkillProfile(actor) {
      if (!actor.userId) {
        throw new TenantScopeError("You cannot change this profile");
      }
      return repository.skill(actor.userId);
    },
    async setSkillProfile(actor, input) {
      const target = input.userId && input.userId !== actor.userId ? input.userId : actor.userId;
      if (!target) {
        throw new TenantScopeError("You cannot change this profile");
      }
      if (target !== actor.userId) {
        await requireStaff(actor);
      }
      const skills = [...new Set((input.skills ?? []).map((skill) => skill.trim()).filter(Boolean))];
      if (skills.length > 20 || skills.some((skill) => skill.length > 40)) {
        throw new ValidationError("Enter shorter skills");
      }
      const hourly = input.hourlyRateCents ?? null;
      if (hourly !== null && (!Number.isInteger(hourly) || hourly < 0)) {
        throw new ValidationError("Enter a rate");
      }
      const profile: SkillProfile = {
        userId: target,
        skills,
        availability: (input.availability ?? "").trim(),
        hourlyRateCents: hourly,
      };
      await repository.saveSkill(profile);
      return profile;
    },
  };
}
