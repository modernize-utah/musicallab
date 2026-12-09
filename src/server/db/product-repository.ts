import type { ContentRepository, AssetRecord, EventRecord, LinkRecord, PageRecord } from "@/server/content/content-service";
import type { CastingRepository, NeedRecord, ProposalRecord } from "@/server/casting/casting-service";
import type { MessageRepository } from "@/server/messages/message-service";
import type { Profile, ProfileRepository } from "@/server/profile/profile-service";
import type { ProjectRecord, ProjectRepository } from "@/server/projects/project-service";
import type { ScopeMode } from "@/server/tenancy/apply-scope";
import { getPrisma } from "@/server/db/client";
import { createId, withScope, type ScopedClient } from "@/server/db/scoped";

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function iso(value: unknown) {
  return value instanceof Date ? value.toISOString() : text(value);
}

function day(value: unknown) {
  if (!value) {
    return null;
  }
  return value instanceof Date ? value.toISOString().slice(0, 10) : text(value).slice(0, 10);
}

function nullableNumber(value: unknown) {
  return typeof value === "number" ? value : null;
}

function proposalRow(record: Partial<ProposalRecord>) {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => key !== "attendance" && key !== "evidenceCount"),
  );
}

function projectFrom(row: Record<string, unknown>): ProjectRecord {
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    organizationId: typeof row.organizationId === "string" ? row.organizationId : null,
    title: text(row.title),
    summary: text(row.summary),
    slug: text(row.slug),
    status: row.status === "published" ? "published" : "draft",
    visibility: row.visibility === "listed" ? "listed" : "unlisted",
    publicToken: text(row.publicToken),
    createdBy: text(row.createdBy),
  };
}

function needFrom(row: Record<string, unknown>, eventIds: string[]): NeedRecord {
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    projectId: text(row.projectId),
    title: text(row.title),
    description: text(row.description),
    capacity: nullableNumber(row.capacity),
    vocalRange: text(row.vocalRange),
    gender: text(row.gender),
    minAge: nullableNumber(row.minAge),
    maxAge: nullableNumber(row.maxAge),
    skills: text(row.skills),
    ready: row.ready === true,
    eventIds,
  };
}

function proposalFrom(row: Record<string, unknown>, attendance: ProposalRecord["attendance"]): ProposalRecord {
  const source = row.source === "staff_recommendation" ? "staff_recommendation" : "application";
  const status = ["submitted", "accepted", "declined", "withdrawn"].includes(text(row.status))
    ? (text(row.status) as ProposalRecord["status"])
    : "submitted";
  const guardianStatus = ["not_required", "pending", "approved", "declined"].includes(text(row.guardianStatus))
    ? (text(row.guardianStatus) as ProposalRecord["guardianStatus"])
    : "not_required";
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    projectId: text(row.projectId),
    needId: text(row.needId),
    applicantId: text(row.applicantId),
    source,
    description: text(row.description),
    vocalRange: text(row.vocalRange),
    gender: text(row.gender),
    status,
    decisionComment: text(row.decisionComment),
    guardianEmail: text(row.guardianEmail),
    guardianStatus,
    createdById: text(row.createdById),
    attendance,
    evidenceCount: 0,
  };
}

async function rolesOf(db: ScopedClient) {
  const rows = await db.roleAssignment.findMany();
  return rows.map((row) => ({
    userId: text(row.userId),
    role: text(row.role),
    organizationId: typeof row.organizationId === "string" ? row.organizationId : null,
  }));
}

async function projectRolesOf(db: ScopedClient, projectId: string) {
  const rows = await db.projectMembership.findMany({ where: { projectId } });
  return rows.map((row) => ({ userId: text(row.userId), role: text(row.role) }));
}

function pageFrom(row: Record<string, unknown>): PageRecord {
  const doc = row.doc && typeof row.doc === "object" && !Array.isArray(row.doc) ? (row.doc as PageRecord["doc"]) : { type: "doc" as const };
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    projectId: text(row.projectId),
    title: text(row.title),
    slug: text(row.slug),
    doc,
    status: row.status === "published" ? "published" : "draft",
  };
}

function linkFrom(row: Record<string, unknown>): LinkRecord {
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    projectId: text(row.projectId),
    proposalId: typeof row.proposalId === "string" ? row.proposalId : null,
    url: text(row.url),
    label: text(row.label),
    embeddable: row.embeddable === true,
    provider: text(row.provider),
  };
}

function eventFrom(row: Record<string, unknown>): EventRecord {
  const kind = row.kind === "rehearsal" || row.kind === "performance" ? row.kind : "other";
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    projectId: text(row.projectId),
    title: text(row.title),
    startsAt: iso(row.startsAt),
    endsAt: iso(row.endsAt),
    location: text(row.location),
    kind,
  };
}

function assetFrom(row: Record<string, unknown>): AssetRecord {
  return {
    id: text(row.id),
    tenantId: text(row.tenantId),
    projectId: text(row.projectId),
    proposalId: typeof row.proposalId === "string" ? row.proposalId : null,
    pathname: text(row.pathname),
    contentType: text(row.contentType),
    size: typeof row.size === "number" ? row.size : 0,
    label: text(row.label),
    uploadedBy: text(row.uploadedBy),
  };
}

export function projectRepository(): ProjectRepository {
  return {
    async list(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.project.findMany({ orderBy: { createdAt: "desc" } }));
      return rows.map((row) => projectFrom(row));
    },
    async get(tenantId, id) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.project.findFirst({ where: { id } }));
      return row ? projectFrom(row) : null;
    },
    async insert(project) {
      await withScope({ type: "tenant", tenantId: project.tenantId }, async (db) => {
        await db.project.create({ data: project });
      });
    },
    async addManager(input) {
      await withScope({ type: "tenant", tenantId: input.tenantId }, async (db) => {
        await db.projectMembership.create({ data: { ...input, role: "manager" } });
      });
    },
    async update(tenantId, id, patch) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.project.updateMany({ where: { id }, data: patch });
      });
      const row = await this.get(tenantId, id);
      if (!row) {
        throw new Error("Project not found");
      }
      return row;
    },
    async listListed() {
      const rows = await withScope({ type: "public-listed" }, async (db) => db.project.findMany({ orderBy: { createdAt: "desc" } }));
      return rows.map((row) => projectFrom(row));
    },
    async getListedBySlug(slug) {
      const row = await withScope({ type: "public-listed" }, async (db) => db.project.findFirst({ where: { slug } }));
      return row ? projectFrom(row) : null;
    },
    async getByToken(token) {
      const row = await withScope({ type: "public-token", token }, async (db) => db.project.findFirst());
      return row ? projectFrom(row) : null;
    },
    async roles(tenantId) {
      return withScope({ type: "tenant", tenantId }, async (db) => rolesOf(db));
    },
    async projectRoles(tenantId, projectId) {
      return withScope({ type: "tenant", tenantId }, async (db) => projectRolesOf(db, projectId));
    },
  };
}

function publicMode(projectId: string, access: "listed" | { token: string }): ScopeMode {
  return { type: "public-project", projectId, access };
}

export function contentRepository(): ContentRepository {
  return {
    async roles(tenantId) {
      return withScope({ type: "tenant", tenantId }, async (db) => rolesOf(db));
    },
    async projectRoles(tenantId, projectId) {
      return withScope({ type: "tenant", tenantId }, async (db) => projectRolesOf(db, projectId));
    },
    async listAssets(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.fileAsset.findMany({ where: { projectId } }));
      return rows.map((row) => assetFrom(row));
    },
    async insertAsset(asset) {
      await withScope({ type: "tenant", tenantId: asset.tenantId }, async (db) => {
        await db.fileAsset.create({ data: asset });
      });
    },
    async listLinks(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.projectLink.findMany({ where: { projectId } }));
      return rows.map((row) => linkFrom(row));
    },
    async insertLink(link) {
      await withScope({ type: "tenant", tenantId: link.tenantId }, async (db) => {
        await db.projectLink.create({ data: link });
      });
    },
    async listEvents(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.projectEvent.findMany({ where: { projectId } }));
      return rows.map((row) => eventFrom(row));
    },
    async insertEvent(event) {
      await withScope({ type: "tenant", tenantId: event.tenantId }, async (db) => {
        await db.projectEvent.create({
          data: { ...event, startsAt: new Date(event.startsAt), endsAt: new Date(event.endsAt) },
        });
      });
    },
    async listPages(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.projectPage.findMany({ where: { projectId } }));
      return rows.map((row) => pageFrom(row));
    },
    async savePage(page) {
      await withScope({ type: "tenant", tenantId: page.tenantId }, async (db) => {
        const existing = await db.projectPage.findFirst({ where: { id: page.id } });
        if (existing) {
          await db.projectPage.updateMany({ where: { id: page.id }, data: page });
          return;
        }
        await db.projectPage.create({ data: page });
      });
    },
    async publicPages(projectId, access) {
      const rows = await withScope(publicMode(projectId, access), async (db) => db.projectPage.findMany({ where: { projectId } }));
      return rows.map((row) => pageFrom(row));
    },
    async publicLinks(projectId, access) {
      const rows = await withScope(publicMode(projectId, access), async (db) => db.projectLink.findMany({ where: { projectId } }));
      return rows.map((row) => linkFrom(row));
    },
    async publicEvents(projectId, access) {
      const rows = await withScope(publicMode(projectId, access), async (db) => db.projectEvent.findMany({ where: { projectId } }));
      return rows.map((row) => eventFrom(row));
    },
    async publicAssets(projectId, access) {
      const rows = await withScope(publicMode(projectId, access), async (db) => db.fileAsset.findMany({ where: { projectId } }));
      return rows.map((row) => assetFrom(row));
    },
    async attachNeed(input) {
      await withScope({ type: "tenant", tenantId: input.tenantId }, async (db) => {
        await db.pageNeed.create({ data: input });
      });
    },
    async publicPageNeeds(projectId, access) {
      const rows = await withScope(publicMode(projectId, access), async (db) => db.pageNeed.findMany({ where: { projectId } }));
      return rows.map((row) => ({ pageId: text(row.pageId), needId: text(row.needId) }));
    },
  };
}

async function withEvents(tenantId: string, row: Record<string, unknown>) {
  const events = await withScope({ type: "tenant", tenantId }, async (db) =>
    db.needEvent.findMany({ where: { needId: text(row.id) } }),
  );
  return needFrom(row, events.map((event) => text(event.eventId)));
}

export function castingRepository(): CastingRepository {
  return {
    async roles(tenantId) {
      return withScope({ type: "tenant", tenantId }, async (db) => rolesOf(db));
    },
    async projectRoles(tenantId, projectId) {
      return withScope({ type: "tenant", tenantId }, async (db) => projectRolesOf(db, projectId));
    },
    async listNeeds(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.projectNeed.findMany({ where: { projectId } }));
      return Promise.all(rows.map((row) => withEvents(tenantId, row)));
    },
    async getNeed(tenantId, needId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.projectNeed.findFirst({ where: { id: needId } }));
      return row ? withEvents(tenantId, row) : null;
    },
    async publicNeeds(projectId, access) {
      const rows = await withScope(publicMode(projectId, access), async (db) => db.projectNeed.findMany({ where: { projectId } }));
      return Promise.all(
        rows.map(async (row) => {
          const events = await withScope(publicMode(projectId, access), async (db) =>
            db.needEvent.findMany({ where: { needId: text(row.id) } }),
          );
          return needFrom(row, events.map((event) => text(event.eventId)));
        }),
      );
    },
    async publicNeed(needId, access) {
      const listed = access === "listed";
      const projects = listed
        ? await withScope({ type: "public-listed" }, async (db) => db.project.findMany())
        : [await withScope({ type: "public-token", token: access.token }, async (db) => db.project.findFirst())].filter(Boolean);
      for (const project of projects) {
        if (!project) {
          continue;
        }
        const projectId = text(project.id);
        const mode = publicMode(projectId, access);
        const need = await withScope(mode, async (db) => db.projectNeed.findFirst({ where: { id: needId, projectId } }));
        if (need) {
          const events = await withScope(mode, async (db) => db.needEvent.findMany({ where: { needId } }));
          return needFrom(need, events.map((event) => text(event.eventId)));
        }
      }
      return null;
    },
    async insertNeed(need) {
      await withScope({ type: "tenant", tenantId: need.tenantId }, async (db) => {
        const { eventIds, ...data } = need;
        await db.projectNeed.create({ data });
        for (const eventId of eventIds) {
          await db.needEvent.create({
            data: { id: createId("needev"), tenantId: need.tenantId, projectId: need.projectId, needId: need.id, eventId },
          });
        }
      });
    },
    async updateNeed(tenantId, needId, patch) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const { eventIds, ...data } = patch;
        if (Object.keys(data).length > 0) {
          await db.projectNeed.updateMany({ where: { id: needId }, data });
        }
        if (eventIds) {
          await db.needEvent.deleteMany({ where: { needId } });
          for (const eventId of eventIds) {
            await db.needEvent.create({
              data: {
                id: createId("needev"),
                tenantId,
                projectId: text(data.projectId),
                needId,
                eventId,
              },
            });
          }
        }
      });
      const need = await this.getNeed(tenantId, needId);
      if (!need) {
        throw new Error("Need not found");
      }
      return need;
    },
    async listProposals(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.volunteerProposal.findMany({ where: { projectId } }),
      );
      return rows.map((row) => proposalFrom(row, []));
    },
    async listForApplicant(userId) {
      const rows = await withScope({ type: "user", userId }, async (db) => db.volunteerProposal.findMany());
      return rows.map((row) => proposalFrom(row, []));
    },
    async listForGuardian(userId, email) {
      const rows = await withScope({ type: "user", userId, email }, async (db) => db.volunteerProposal.findMany());
      return rows.map((row) => proposalFrom(row, []));
    },
    async getProposal(tenantId, proposalId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.volunteerProposal.findFirst({ where: { id: proposalId } }),
      );
      return row ? proposalFrom(row, []) : null;
    },
    async insertLink(link) {
      await withScope({ type: "tenant", tenantId: link.tenantId }, async (db) => {
        await db.projectLink.create({ data: link });
      });
    },
    async insertProposal(proposal) {
      await withScope({ type: "user", userId: proposal.applicantId }, async (db) => {
        if (proposal.source === "application") {
          await db.volunteerProposal.create({ data: proposalRow(proposal) });
          for (const item of proposal.attendance) {
            await db.proposalAvailability.create({
              data: {
                id: createId("avail"),
                tenantId: proposal.tenantId,
                projectId: proposal.projectId,
                proposalId: proposal.id,
                applicantId: proposal.applicantId,
                eventId: item.eventId,
                canAttend: item.canAttend,
              },
            });
          }
        }
      });
      if (proposal.source === "staff_recommendation") {
        await withScope({ type: "tenant", tenantId: proposal.tenantId }, async (db) => {
          await db.volunteerProposal.create({ data: proposalRow(proposal) });
        });
      }
    },
    async updateProposal(tenantId, proposalId, patch) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.volunteerProposal.updateMany({ where: { id: proposalId }, data: proposalRow(patch) });
      });
      const proposal = await this.getProposal(tenantId, proposalId);
      if (!proposal) {
        throw new Error("Proposal not found");
      }
      return proposal;
    },
    async updateOwnProposal(userId, proposalId, patch) {
      await withScope({ type: "user", userId }, async (db) => {
        await db.volunteerProposal.updateMany({ where: { id: proposalId }, data: { status: patch.status } });
      });
      const rows = await this.listForApplicant(userId);
      const proposal = rows.find((row) => row.id === proposalId);
      if (!proposal) {
        throw new Error("Proposal not found");
      }
      return proposal;
    },
    async birthDate(userId) {
      const profile = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return profile ? day(profile.birthDate) : null;
    },
    async saveGuardian(input) {
      await withScope({ type: "user", userId: input.studentUserId }, async (db) => {
        const existing = await db.guardianLink.findFirst({ where: { guardianEmail: input.guardianEmail } });
        if (existing) {
          return;
        }
        await db.guardianLink.create({
          data: {
            id: createId("guard"),
            studentUserId: input.studentUserId,
            guardianEmail: input.guardianEmail,
            status: "invited",
          },
        });
      });
    },
    async decideGuardian(input) {
      await withScope({ type: "user", userId: input.guardianUserId, email: input.email }, async (db) => {
        await db.volunteerProposal.updateMany({
          where: { id: input.proposalId, guardianEmail: input.email },
          data: { guardianStatus: input.guardianStatus },
        });
        await db.guardianLink.updateMany({
          where: { guardianEmail: input.email },
          data: { guardianUserId: input.guardianUserId, status: "active" },
        });
      });
      const rows = await this.listForGuardian(input.guardianUserId, input.email);
      const proposal = rows.find((row) => row.id === input.proposalId);
      if (!proposal) {
        throw new Error("Proposal not found");
      }
      return proposal;
    },
    async acceptedCount(tenantId, needId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.volunteerProposal.findMany({ where: { needId, status: "accepted" } }),
      );
      return rows.length;
    },
  };
}

export function messageRepository(): MessageRepository {
  return {
    async roles(tenantId) {
      return withScope({ type: "tenant", tenantId }, async (db) => rolesOf(db));
    },
    async projectRoles(tenantId, projectId) {
      return withScope({ type: "tenant", tenantId }, async (db) => projectRolesOf(db, projectId));
    },
    async acceptedApplicantIds(tenantId, projectId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.volunteerProposal.findMany({ where: { projectId, status: "accepted" } }),
      );
      return rows.map((row) => text(row.applicantId));
    },
    async preferences(userIds) {
      const prefs = [];
      for (const userId of userIds) {
        const profile = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
        const account = await getPrisma().user.findUnique({ where: { id: userId } });
        prefs.push({
          userId,
          email: account?.email ?? "",
          emailOptIn: profile?.emailOptIn === true,
          smsOptIn: profile?.smsOptIn === true,
        });
      }
      return prefs;
    },
    async insert(input) {
      await withScope({ type: "tenant", tenantId: input.tenantId }, async (db) => {
        await db.projectMessage.create({
          data: {
            id: input.messageId,
            tenantId: input.tenantId,
            projectId: input.projectId,
            authorId: input.authorId,
            body: input.body,
          },
        });
        for (const userId of input.recipients) {
          await db.messageRecipient.create({
            data: {
              id: createId("inbox"),
              tenantId: input.tenantId,
              messageId: input.messageId,
              projectId: input.projectId,
              userId,
              authorId: input.authorId,
              body: input.body,
            },
          });
        }
      });
    },
    async inbox(userId) {
      const rows = await withScope({ type: "user", userId }, async (db) => db.messageRecipient.findMany());
      return rows.map((row) => ({
        id: text(row.id),
        messageId: text(row.messageId),
        tenantId: text(row.tenantId),
        projectId: text(row.projectId),
        userId: text(row.userId),
        authorId: text(row.authorId),
        body: text(row.body),
        readAt: row.readAt instanceof Date ? row.readAt.toISOString() : null,
        createdAt: iso(row.createdAt),
      }));
    },
    async markRead(userId, recipientId) {
      await withScope({ type: "user", userId }, async (db) => {
        await db.messageRecipient.updateMany({ where: { id: recipientId }, data: { readAt: new Date() } });
      });
    },
  };
}

function profileFrom(row: Record<string, unknown>): Profile {
  return {
    userId: text(row.userId),
    displayName: text(row.displayName),
    birthDate: day(row.birthDate),
    phone: text(row.phone),
    emailOptIn: row.emailOptIn === true,
    smsOptIn: row.smsOptIn === true,
    activeTenantId: typeof row.activeTenantId === "string" ? row.activeTenantId : null,
  };
}

export function profileRepository(): ProfileRepository {
  return {
    async get(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return row ? profileFrom(row) : null;
    },
    async save(profile) {
      const data = {
        ...profile,
        birthDate: profile.birthDate ? new Date(`${profile.birthDate}T00:00:00.000Z`) : null,
      };
      const write = () =>
        withScope({ type: "user", userId: profile.userId }, async (db) => {
          const existing = await db.userProfile.findFirst();
          if (!existing) return db.userProfile.create({ data });
          await db.userProfile.updateMany({ where: {}, data });
          return db.userProfile.findFirst();
        });
      let saved: Record<string, unknown> | null;
      try {
        saved = await write();
      } catch (error) {
        const code = typeof error === "object" && error && "code" in error ? error.code : "";
        if (code !== "P2002") throw error;
        saved = await write();
      }
      return profileFrom(saved ?? profile);
    },
  };
}

export async function readPublicAsset(assetId: string) {
  const row = await withScope({ type: "asset", assetId }, async (db) => db.fileAsset.findFirst());
  return row ? assetFrom(row) : null;
}
