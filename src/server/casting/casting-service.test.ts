import type { Actor } from "@/server/auth/actor";
import { createCastingService, type CastingRepository, type NeedRecord, type ProposalRecord } from "@/server/casting/casting-service";
import { ValidationError } from "@/server/tenancy/errors";

const staff: Actor = { tenantId: "tenant_acme", userId: "user_staff", email: "staff@example.com", method: "session" };
const youth: Actor = { tenantId: null, userId: "user_youth", email: "youth@example.com", method: "session" };
const adult: Actor = { tenantId: null, userId: "user_adult", email: "adult@example.com", method: "session" };
const guardian: Actor = { tenantId: null, userId: "user_guard", email: "parent@example.com", method: "session" };

const need: NeedRecord = {
  id: "need_lead",
  tenantId: "tenant_acme",
  projectId: "project_show",
  title: "Lead",
  description: "Sings the lead",
  capacity: 1,
  vocalRange: "tenor",
  gender: "",
  minAge: 14,
  maxAge: 18,
  skills: "",
  ready: false,
  eventIds: ["event_show"],
};

function repository(birthDates: Record<string, string | null> = { user_youth: "2012-01-01", user_adult: "1990-01-01" }) {
  const proposals: ProposalRecord[] = [];
  const repo: CastingRepository = {
    async roles() {
      return [{ userId: "user_staff", role: "owner", organizationId: null }];
    },
    async projectRoles() {
      return [{ userId: "user_staff", role: "manager" }];
    },
    async listNeeds() {
      return [need];
    },
    async getNeed() {
      return need;
    },
    async publicNeed() {
      return need;
    },
    async publicNeeds() {
      return [need];
    },
    async insertNeed() {},
    async updateNeed(_tenantId, _needId, patch) {
      return { ...need, ...patch };
    },
    async listProposals() {
      return proposals;
    },
    async listForApplicant(userId) {
      return proposals.filter((proposal) => proposal.applicantId === userId);
    },
    async listForGuardian(_userId, email) {
      return proposals.filter((proposal) => proposal.guardianEmail === email);
    },
    async getProposal(_tenantId, proposalId) {
      return proposals.find((proposal) => proposal.id === proposalId) ?? null;
    },
    async insertProposal(proposal) {
      proposals.push(proposal);
    },
    async insertLink() {},
    async updateProposal(_tenantId, proposalId, patch) {
      const proposal = proposals.find((item) => item.id === proposalId);
      if (!proposal) {
        throw new Error("missing");
      }
      Object.assign(proposal, patch);
      return proposal;
    },
    async updateOwnProposal(userId, proposalId, patch) {
      const proposal = proposals.find((item) => item.id === proposalId && item.applicantId === userId);
      if (!proposal) {
        throw new Error("missing");
      }
      Object.assign(proposal, patch);
      return proposal;
    },
    async birthDate(userId) {
      return birthDates[userId] ?? null;
    },
    async saveGuardian() {},
    async decideGuardian(input) {
      const proposal = proposals.find((item) => item.id === input.proposalId && item.guardianEmail === input.email);
      if (!proposal) {
        throw new Error("missing");
      }
      proposal.guardianStatus = input.guardianStatus;
      return proposal;
    },
    async acceptedCount(_tenantId, needId) {
      return proposals.filter((proposal) => proposal.needId === needId && proposal.status === "accepted").length;
    },
  };
  return { repo, proposals };
}

describe("casting service", () => {
  const today = () => new Date("2026-11-25T00:00:00Z");

  it("requires evidence on an application and a guardian before a minor is accepted", async () => {
    const { repo } = repository();
    const service = createCastingService(repo, today);
    await expect(
      service.apply(youth, { needId: need.id, access: "listed", description: "I can sing", evidenceCount: 0 }),
    ).rejects.toThrow(ValidationError);
    const proposal = await service.apply(youth, {
      needId: need.id,
      access: "listed",
      description: "I can sing",
      guardianEmail: "parent@example.com",
      evidenceCount: 1,
    });
    expect(proposal.guardianStatus).toBe("pending");
    await expect(service.accept(staff, proposal.id, "Yes")).rejects.toThrow(/guardian/i);
    await service.guardianDecision(guardian, proposal.id, "approved");
    await expect(service.accept(staff, proposal.id, "Yes")).resolves.toMatchObject({ status: "accepted" });
  });

  it("requires a comment to decline and stops when capacity is reached", async () => {
    const { repo } = repository();
    const service = createCastingService(repo, today);
    const first = await service.apply(adult, {
      needId: need.id,
      access: "listed",
      description: "I can sing",
      evidenceCount: 1,
    });
    await expect(service.decline(staff, first.id, "  ")).rejects.toThrow(ValidationError);
    await service.accept(staff, first.id);
    const second = await service.apply(adult, {
      needId: need.id,
      access: { token: "t".repeat(24) },
      description: "Me too",
      evidenceCount: 2,
    });
    await expect(service.accept(staff, second.id)).rejects.toThrow(/fulfilled/i);
  });

  it("lets staff recommend someone without evidence", async () => {
    const { repo } = repository();
    const service = createCastingService(repo, today);
    await expect(
      service.recommend(staff, { needId: need.id, applicantId: "user_adult", description: "Known singer" }),
    ).resolves.toMatchObject({ source: "staff_recommendation", evidenceCount: 0 });
  });
});
