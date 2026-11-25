import type { Actor } from "@/server/auth/actor";
import { requireTenant } from "@/server/auth/actor";
import { canManageProject, type ProjectRoleRecord, type RoleRecord } from "@/server/access";
import { isUnder18 } from "@/lib/age";
import { classifyLink } from "@/lib/embeds";
import { createId } from "@/server/db/scoped";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type NeedRecord = {
  id: string;
  tenantId: string;
  projectId: string;
  title: string;
  description: string;
  capacity: number | null;
  vocalRange: string;
  gender: string;
  minAge: number | null;
  maxAge: number | null;
  skills: string;
  ready: boolean;
  eventIds: string[];
};

export type ProposalRecord = {
  id: string;
  tenantId: string;
  projectId: string;
  needId: string;
  applicantId: string;
  source: "application" | "staff_recommendation";
  description: string;
  vocalRange: string;
  gender: string;
  status: "submitted" | "accepted" | "declined" | "withdrawn";
  decisionComment: string;
  guardianEmail: string;
  guardianStatus: "not_required" | "pending" | "approved" | "declined";
  createdById: string;
  attendance: Array<{ eventId: string; canAttend: boolean }>;
  evidenceCount: number;
};

export type CastingRepository = {
  roles(tenantId: string): Promise<RoleRecord[]>;
  projectRoles(tenantId: string, projectId: string): Promise<ProjectRoleRecord[]>;
  listNeeds(tenantId: string, projectId: string): Promise<NeedRecord[]>;
  getNeed(tenantId: string, needId: string): Promise<NeedRecord | null>;
  publicNeed(needId: string, access: "listed" | { token: string }): Promise<NeedRecord | null>;
  publicNeeds(projectId: string, access: "listed" | { token: string }): Promise<NeedRecord[]>;
  insertNeed(need: NeedRecord): Promise<void>;
  updateNeed(tenantId: string, needId: string, patch: Partial<NeedRecord>): Promise<NeedRecord>;
  listProposals(tenantId: string, projectId: string): Promise<ProposalRecord[]>;
  listForApplicant(userId: string): Promise<ProposalRecord[]>;
  listForGuardian(userId: string, email: string): Promise<ProposalRecord[]>;
  getProposal(tenantId: string, proposalId: string): Promise<ProposalRecord | null>;
  insertProposal(proposal: ProposalRecord): Promise<void>;
  insertLink(link: {
    id: string;
    tenantId: string;
    projectId: string;
    proposalId: string;
    url: string;
    label: string;
    embeddable: boolean;
    provider: string;
  }): Promise<void>;
  updateProposal(tenantId: string, proposalId: string, patch: Partial<ProposalRecord>): Promise<ProposalRecord>;
  updateOwnProposal(userId: string, proposalId: string, patch: Partial<ProposalRecord>): Promise<ProposalRecord>;
  birthDate(userId: string): Promise<string | null>;
  saveGuardian(input: { studentUserId: string; guardianEmail: string }): Promise<void>;
  decideGuardian(input: { email: string; proposalId: string; guardianStatus: "approved" | "declined"; guardianUserId: string }): Promise<ProposalRecord>;
  acceptedCount(tenantId: string, needId: string): Promise<number>;
};

function requireUser(actor: Actor) {
  if (!actor.userId) {
    throw new TenantScopeError("unauthorized");
  }
  return actor.userId;
}

async function assertManager(repository: CastingRepository, actor: Actor, projectId: string) {
  const tenantId = requireTenant(actor);
  const [roles, memberships] = await Promise.all([
    repository.roles(tenantId),
    repository.projectRoles(tenantId, projectId),
  ]);
  if (!canManageProject({ roles, memberships, userId: actor.userId, machine: actor.method === "api-key" })) {
    throw new ValidationError("You cannot manage this project");
  }
  return tenantId;
}

export function castingComplete(needs: NeedRecord[], proposals: ProposalRecord[]) {
  if (needs.length === 0) {
    return false;
  }
  return needs.every((need) => {
    const accepted = proposals.filter((proposal) => proposal.needId === need.id && proposal.status === "accepted").length;
    if (need.capacity == null) {
      return need.ready;
    }
    return accepted >= need.capacity;
  });
}

export function createCastingService(repository: CastingRepository, now: () => Date = () => new Date()) {
  return {
    async listProposals(actor: Actor, projectId: string) {
      const tenantId = await assertManager(repository, actor, projectId);
      const proposals = await repository.listProposals(tenantId, projectId);
      return proposals.filter((proposal) => proposal.tenantId === tenantId);
    },
    async publicNeeds(projectId: string, access: "listed" | { token: string }) {
      const needs = await repository.publicNeeds(projectId, access);
      return needs.filter((need) => need.projectId === projectId);
    },
    async listNeeds(actor: Actor, projectId: string) {
      const tenantId = requireTenant(actor);
      const needs = await repository.listNeeds(tenantId, projectId);
      return needs.filter((need) => need.tenantId === tenantId);
    },
    async createNeed(actor: Actor, projectId: string, input: Omit<NeedRecord, "id" | "tenantId" | "projectId" | "ready">) {
      const tenantId = await assertManager(repository, actor, projectId);
      if (!input.title.trim()) {
        throw new ValidationError("Need title is required");
      }
      if (input.capacity != null && (!Number.isInteger(input.capacity) || input.capacity < 1)) {
        throw new ValidationError("Capacity must be a positive number or empty");
      }
      const need: NeedRecord = {
        ...input,
        title: input.title.trim(),
        id: createId("need"),
        tenantId,
        projectId,
        ready: false,
      };
      await repository.insertNeed(need);
      return need;
    },
    async markReady(actor: Actor, needId: string, ready: boolean) {
      const tenantId = requireTenant(actor);
      const need = await repository.getNeed(tenantId, needId);
      if (!need || need.tenantId !== tenantId) {
        throw new ValidationError("Need not found");
      }
      await assertManager(repository, actor, need.projectId);
      return repository.updateNeed(tenantId, needId, { ready });
    },
    async apply(
      actor: Actor,
      input: {
        needId: string;
        access: "listed" | { token: string };
        description: string;
        vocalRange?: string;
        gender?: string;
        guardianEmail?: string;
        attendance?: Array<{ eventId: string; canAttend: boolean }>;
        evidenceCount: number;
        links?: string[];
      },
    ) {
      const userId = requireUser(actor);
      const need = await repository.publicNeed(input.needId, input.access);
      if (!need) {
        throw new ValidationError("This need is not open");
      }
      const links = (input.links ?? []).map((value) => value.trim()).filter(Boolean);
      for (const link of links) {
        let url: URL;
        try {
          url = new URL(link);
        } catch {
          throw new ValidationError("Evidence links must start with https://");
        }
        if (url.protocol !== "https:") {
          throw new ValidationError("Evidence links must start with https://");
        }
      }
      const evidenceCount = input.evidenceCount + links.length;
      if (evidenceCount < 1) {
        throw new ValidationError("Add a file or a link that shows your ability");
      }
      const birthDate = await repository.birthDate(userId);
      if (!birthDate) {
        throw new ValidationError("Add your birth date before you apply");
      }
      const minor = isUnder18(birthDate, now());
      const guardianEmail = (input.guardianEmail ?? "").trim().toLowerCase();
      if (minor && !guardianEmail.includes("@")) {
        throw new ValidationError("A parent or guardian email is required");
      }
      if (minor) {
        await repository.saveGuardian({ studentUserId: userId, guardianEmail });
      }
      const proposal: ProposalRecord = {
        id: createId("proposal"),
        tenantId: need.tenantId,
        projectId: need.projectId,
        needId: need.id,
        applicantId: userId,
        source: "application",
        description: input.description.trim(),
        vocalRange: (input.vocalRange ?? "").trim(),
        gender: (input.gender ?? "").trim(),
        status: "submitted",
        decisionComment: "",
        guardianEmail: minor ? guardianEmail : "",
        guardianStatus: minor ? "pending" : "not_required",
        createdById: userId,
        attendance: input.attendance ?? [],
        evidenceCount,
      };
      if (!proposal.description) {
        throw new ValidationError("Describe how you can fulfill this need");
      }
      await repository.insertProposal(proposal);
      for (const url of links) {
        const classified = classifyLink(url);
        await repository.insertLink({
          id: createId("link"),
          tenantId: need.tenantId,
          projectId: need.projectId,
          proposalId: proposal.id,
          url,
          label: "Evidence",
          embeddable: classified.embeddable,
          provider: classified.provider,
        });
      }
      return proposal;
    },
    async recommend(
      actor: Actor,
      input: { needId: string; applicantId: string; description: string },
    ) {
      const tenantId = requireTenant(actor);
      const need = await repository.getNeed(tenantId, input.needId);
      if (!need) {
        throw new ValidationError("Need not found");
      }
      await assertManager(repository, actor, need.projectId);
      const birthDate = await repository.birthDate(input.applicantId);
      const minor = birthDate ? isUnder18(birthDate, now()) : false;
      const proposal: ProposalRecord = {
        id: createId("proposal"),
        tenantId,
        projectId: need.projectId,
        needId: need.id,
        applicantId: input.applicantId,
        source: "staff_recommendation",
        description: input.description.trim() || "Recommended by project staff",
        vocalRange: "",
        gender: "",
        status: "submitted",
        decisionComment: "",
        guardianEmail: "",
        guardianStatus: minor ? "pending" : "not_required",
        createdById: actor.userId ?? "",
        attendance: [],
        evidenceCount: 0,
      };
      await repository.insertProposal(proposal);
      return proposal;
    },
    async accept(actor: Actor, proposalId: string, comment = "") {
      const tenantId = requireTenant(actor);
      const proposal = await repository.getProposal(tenantId, proposalId);
      if (!proposal || proposal.status !== "submitted") {
        throw new ValidationError("Proposal cannot be accepted");
      }
      await assertManager(repository, actor, proposal.projectId);
      const birthDate = await repository.birthDate(proposal.applicantId);
      if (!birthDate) {
        throw new ValidationError("The applicant needs a birth date before this proposal can be accepted");
      }
      if (isUnder18(birthDate, now()) && proposal.guardianStatus !== "approved") {
        throw new ValidationError("A parent or guardian must approve this proposal first");
      }
      const need = await repository.getNeed(tenantId, proposal.needId);
      if (need?.capacity != null) {
        const accepted = await repository.acceptedCount(tenantId, proposal.needId);
        if (accepted >= need.capacity) {
          throw new ValidationError("This need is already fulfilled");
        }
      }
      return repository.updateProposal(tenantId, proposalId, {
        status: "accepted",
        decisionComment: comment.trim(),
      });
    },
    async decline(actor: Actor, proposalId: string, comment: string) {
      const tenantId = requireTenant(actor);
      if (!comment.trim()) {
        throw new ValidationError("Add a comment when you decline a proposal");
      }
      const proposal = await repository.getProposal(tenantId, proposalId);
      if (!proposal || proposal.status !== "submitted") {
        throw new ValidationError("Proposal cannot be declined");
      }
      await assertManager(repository, actor, proposal.projectId);
      return repository.updateProposal(tenantId, proposalId, {
        status: "declined",
        decisionComment: comment.trim(),
      });
    },
    async withdraw(actor: Actor, proposalId: string) {
      return repository.updateOwnProposal(requireUser(actor), proposalId, { status: "withdrawn" });
    },
    async guardianDecision(actor: Actor, proposalId: string, decision: "approved" | "declined") {
      const email = actor.email?.trim().toLowerCase() ?? "";
      if (!email) {
        throw new TenantScopeError("unauthorized");
      }
      return repository.decideGuardian({
        email,
        proposalId,
        guardianStatus: decision,
        guardianUserId: requireUser(actor),
      });
    },
    async mine(actor: Actor) {
      return repository.listForApplicant(requireUser(actor));
    },
    async guardianQueue(actor: Actor) {
      const email = actor.email?.trim().toLowerCase() ?? "";
      if (!email) {
        return [];
      }
      const rows = await repository.listForGuardian(requireUser(actor), email);
      return rows.filter((row) => row.guardianEmail === email && row.guardianStatus === "pending");
    },
    castingComplete,
  };
}

export type CastingService = ReturnType<typeof createCastingService>;
