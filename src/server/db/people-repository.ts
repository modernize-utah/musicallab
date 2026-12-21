import { getPrisma } from "@/server/db/client";
import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { PersonRelationship } from "@/lib/minors";
import type { PeopleRepository, Position } from "@/server/productions/people-service";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function day(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === "string" && value ? value.slice(0, 10) : null;
}

function kind(value: unknown): PersonRelationship["kind"] {
  return value === "parent" || value === "sibling" ? value : "guardian";
}

export function peopleRepository(): PeopleRepository {
  return {
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      if (!row) return null;
      const status = text(row.status);
      const producerTenantId = text(row.producerTenantId);
      const tenant = await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => db.tenant.findFirst());
      const project = await withScope(platform, async (db) => db.labProject.findFirst({ where: { id: text(row.projectId) } }));
      return {
        producerTenantId,
        status: status === "awaiting_payment" || status === "void" ? status : "accepted",
        state: typeof tenant?.state === "string" ? tenant.state : null,
        title: text(project?.title),
      };
    },
    async role(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? text(row.role) : null;
    },
    async ensureMember(tenantId, userId) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.membership.findFirst({ where: { userId } });
        if (existing) return;
        await db.membership.create({ data: { id: createId("member"), tenantId, userId, role: "member" } });
        await db.roleAssignment.create({
          data: { id: createId("role"), tenantId, userId, role: "member", organizationId: null },
        });
      });
      await withScope({ type: "user", userId }, async (db) => {
        const profile = await db.userProfile.findFirst();
        if (!profile) {
          await db.userProfile.create({ data: { userId, displayName: "", activeTenantId: tenantId } });
          return;
        }
        if (!profile.activeTenantId || profile.activeTenantId === PLATFORM_TENANT_ID) {
          await db.userProfile.updateMany({ where: {}, data: { activeTenantId: tenantId } });
        }
      });
    },
    async assignments(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAssignment.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ userId: text(row.userId), position: text(row.position) }));
    },
    async insertAssignment(tenantId, licenseId, userId, position) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.prodAssignment.findFirst({ where: { licenseId, userId, position } });
        if (existing) return;
        await db.prodAssignment.create({
          data: { id: createId("assign"), tenantId, licenseId, userId, position },
        });
      });
    },
    async invites(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodInvite.findMany({ where: { licenseId } }));
      return rows.map((row) => ({
        email: text(row.email),
        positions: Array.isArray(row.positions) ? row.positions.filter((item): item is string => typeof item === "string") : [],
        acceptedAt: row.acceptedAt instanceof Date ? row.acceptedAt.toISOString() : null,
      }));
    },
    async members(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findMany());
      return rows.map((row) => text(row.userId)).filter(Boolean);
    },
    async people(userIds) {
      const unique = [...new Set(userIds.filter(Boolean))];
      if (unique.length === 0) return [];
      const users = await getPrisma().user.findMany({
        where: { id: { in: unique } },
        select: { id: true, name: true, email: true },
      });
      return users.map((user) => ({ userId: user.id, name: user.name ?? "", email: user.email ?? "" }));
    },
    async userByEmail(email) {
      const user = await getPrisma().user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true, name: true, email: true },
      });
      return user ? { userId: user.id, name: user.name ?? "", email: user.email ?? "" } : null;
    },
    async relationships(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodRelationship.findMany());
      return rows.map((row) => ({ kind: kind(row.kind), fromUserId: text(row.fromUserId), toUserId: text(row.toUserId) }));
    },
    async insertRelationship(tenantId, link) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.prodRelationship.findFirst({
          where: { kind: link.kind, fromUserId: link.fromUserId, toUserId: link.toUserId },
        });
        if (existing) return;
        await db.prodRelationship.create({
          data: { id: createId("relate"), tenantId, kind: link.kind, fromUserId: link.fromUserId, toUserId: link.toUserId },
        });
      });
    },
    async policies() {
      const rows = await withScope(platform, async (db) => db.minorPolicy.findMany());
      return rows.map((row) => ({
        state: text(row.state),
        guardianRequiredUnder: typeof row.guardianRequiredUnder === "number" ? row.guardianRequiredUnder : 18,
        chatLimited: row.chatLimited !== false,
      }));
    },
    async birthDate(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return day(row?.birthDate);
    },
    async readPerformer(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return {
        vocalRange: text(row?.vocalRange),
        training: text(row?.training),
        interests: text(row?.interests),
      };
    },
    async listMedia(userId) {
      const rows = await withScope({ type: "user", userId }, async (db) => db.profileMedia.findMany());
      return rows.map((row) => ({ id: text(row.id), kind: text(row.kind), url: text(row.url) }));
    },
    async savePerformer(userId, fields) {
      await withScope({ type: "user", userId }, async (db) => {
        const existing = await db.userProfile.findFirst();
        if (!existing) {
          await db.userProfile.create({ data: { userId, displayName: "", ...fields } });
          return;
        }
        await db.userProfile.updateMany({ where: {}, data: fields });
      });
    },
    async insertMedia(userId, media) {
      await withScope({ type: "user", userId }, async (db) => {
        await db.profileMedia.create({ data: { id: createId("media"), userId, ...media } });
      });
    },
    async insertInvite(tenantId, invite) {
      const id = createId("invite");
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodInvite.create({
          data: { id, tenantId, licenseId: invite.licenseId, email: invite.email, positions: invite.positions, tokenHash: invite.tokenHash, expiresAt: invite.expiresAt },
        });
      });
      return id;
    },
    async findInvite(tokenHash) {
      const row = await withScope({ type: "invite", tokenHash }, async (db) => db.prodInvite.findFirst());
      if (!row) return null;
      return {
        id: text(row.id),
        tenantId: text(row.tenantId),
        licenseId: text(row.licenseId),
        email: text(row.email),
        positions: Array.isArray(row.positions) ? row.positions.filter((item): item is string => typeof item === "string") : [],
        expiresAt: row.expiresAt instanceof Date ? row.expiresAt.toISOString() : text(row.expiresAt),
        acceptedAt: row.acceptedAt instanceof Date ? row.acceptedAt.toISOString() : null,
      };
    },
    async markAccepted(tenantId, inviteId) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodInvite.updateMany({ where: { id: inviteId }, data: { acceptedAt: new Date() } });
      });
    },
  };
}

export type { Position };
