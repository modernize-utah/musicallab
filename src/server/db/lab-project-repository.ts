import { getPrisma } from "@/server/db/client";
import { withScope } from "@/server/db/scoped";
import type { InviteRole, LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type {
  LabPitch,
  LabProjectRepository,
  StoredInvite,
  StoredProject,
  StoredRole,
} from "@/server/projects/lab-project-service";

const ROLES = new Set<LabRole>(["owner", "project_manager", "collaborator", "voter", "commenter", "service_provider"]);
const INVITES = new Set<InviteRole>(["collaborator", "voter", "commenter"]);

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function roleOf(value: unknown): LabRole {
  if (typeof value === "string" && ROLES.has(value as LabRole)) {
    return value as LabRole;
  }
  throw new Error("Unknown lab role");
}

function inviteRole(value: unknown): InviteRole {
  if (typeof value === "string" && INVITES.has(value as InviteRole)) {
    return value as InviteRole;
  }
  throw new Error("Unknown invite role");
}

function when(value: unknown) {
  return value instanceof Date ? value.toISOString() : text(value);
}

function projectOf(row: Record<string, unknown>): StoredProject {
  return {
    id: text(row.id),
    pitchId: text(row.pitchId),
    title: text(row.title),
    slug: text(row.slug),
    workflowPhase: text(row.workflowPhase),
    catalogStatus: text(row.catalogStatus),
    publicAvailable: row.publicAvailable === true,
  };
}

function roleRow(row: Record<string, unknown>): StoredRole {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    userId: text(row.userId),
    role: roleOf(row.role),
  };
}

function pitchOf(row: Record<string, unknown>): LabPitch {
  return {
    id: text(row.id),
    title: text(row.title),
    slug: text(row.slug) || null,
    ownerUserId: text(row.ownerUserId),
    status: row.status === "published" ? "published" : "draft",
  };
}

export function labProjectRepository(): LabProjectRepository {
  const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
  return {
    async pitch(id) {
      const row = await withScope(scope, async (db) => db.pitch.findFirst({ where: { id } }));
      return row ? pitchOf(row) : null;
    },
    async pitchBySlug(slug) {
      const row = await withScope(scope, async (db) => db.pitch.findFirst({ where: { slug } }));
      return row ? pitchOf(row) : null;
    },
    async isStaff(userId) {
      const row = await withScope(scope, async (db) => db.membership.findFirst({ where: { userId, role: "staff" } }));
      return Boolean(row);
    },
    async staffUsers() {
      const rows = await withScope(scope, async (db) => db.membership.findMany({ where: { role: "staff" } }));
      const userIds = rows.map((row) => text(row.userId)).filter(Boolean);
      if (userIds.length === 0) {
        return [];
      }
      const users = await getPrisma().user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      });
      return userIds.map((userId) => {
        const user = users.find((item) => item.id === userId);
        return { userId, name: user?.name ?? "", email: user?.email ?? "" };
      });
    },
    async projectByPitch(pitchId) {
      const row = await withScope(scope, async (db) => db.labProject.findFirst({ where: { pitchId } }));
      return row ? projectOf(row) : null;
    },
    async project(id) {
      const row = await withScope(scope, async (db) => db.labProject.findFirst({ where: { id } }));
      return row ? projectOf(row) : null;
    },
    async projects() {
      const rows = await withScope(scope, async (db) => db.labProject.findMany());
      return rows.map(projectOf);
    },
    async roles(projectId) {
      const rows = await withScope(scope, async (db) => db.labProjectRole.findMany({ where: { projectId } }));
      return rows.map(roleRow);
    },
    async rolesForUser(userId) {
      const rows = await withScope(scope, async (db) => db.labProjectRole.findMany({ where: { userId } }));
      return rows.map(roleRow);
    },
    async people(userIds) {
      const unique = [...new Set(userIds)];
      if (unique.length === 0) {
        return [];
      }
      const users = await getPrisma().user.findMany({
        where: { id: { in: unique } },
        select: { id: true, name: true, email: true },
      });
      return users.map((user) => ({ userId: user.id, name: user.name ?? "", email: user.email ?? "" }));
    },
    async createProject(project, roles) {
      await withScope(scope, async (db) => {
        await db.labProject.create({
          data: {
            id: project.id,
            tenantId: PLATFORM_TENANT_ID,
            pitchId: project.pitchId,
            title: project.title,
            slug: project.slug,
            workflowPhase: project.workflowPhase,
            catalogStatus: project.catalogStatus,
            publicAvailable: project.publicAvailable,
          },
        });
        for (const role of roles) {
          await db.labProjectRole.create({
            data: {
              id: role.id,
              tenantId: PLATFORM_TENANT_ID,
              projectId: role.projectId,
              userId: role.userId,
              role: role.role,
            },
          });
        }
      });
    },
    async createInvite(invite) {
      await withScope(scope, async (db) => {
        await db.labProjectInvite.create({
          data: {
            id: invite.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: invite.projectId,
            email: invite.email,
            role: invite.role,
            tokenHash: invite.tokenHash,
            expiresAt: new Date(invite.expiresAt),
          },
        });
      });
    },
    async inviteByHash(hash) {
      const row = await withScope(scope, async (db) => db.labProjectInvite.findFirst({ where: { tokenHash: hash } }));
      if (!row) {
        return null;
      }
      const invite: StoredInvite = {
        id: text(row.id),
        projectId: text(row.projectId),
        email: text(row.email),
        role: inviteRole(row.role),
        tokenHash: text(row.tokenHash),
        expiresAt: when(row.expiresAt),
        acceptedAt: row.acceptedAt ? when(row.acceptedAt) : null,
      };
      return invite;
    },
    async acceptInvite(inviteId, role) {
      await withScope(scope, async (db) => {
        const existing = await db.labProjectRole.findFirst({
          where: { projectId: role.projectId, userId: role.userId, role: role.role },
        });
        if (!existing) {
          await db.labProjectRole.create({
            data: {
              id: role.id,
              tenantId: PLATFORM_TENANT_ID,
              projectId: role.projectId,
              userId: role.userId,
              role: role.role,
            },
          });
        }
        await db.labProjectInvite.updateMany({ where: { id: inviteId }, data: { acceptedAt: new Date() } });
      });
    },
    async replaceManager(projectId, role) {
      await withScope(scope, async (db) => {
        await db.labProjectRole.deleteMany({ where: { projectId, role: "project_manager" } });
        await db.labProjectRole.create({
          data: {
            id: role.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId,
            userId: role.userId,
            role: role.role,
          },
        });
      });
    },
  };
}
