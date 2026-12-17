import type { CommunityRepository, CommunitySummary, OrganizationRecord } from "@/server/communities/community-service";
import { withScope } from "@/server/db/scoped";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

export async function isTenantMember(userId: string, tenantId: string): Promise<boolean> {
  const row = await withScope({ type: "user", userId }, async (db) =>
    db.membership.findFirst({ where: { tenantId } }),
  );
  return row !== null;
}

export function communityRepository(): CommunityRepository {
  return {
    async insertCommunity(input) {
      await withScope({ type: "provision", tenantId: input.id }, async (db) => {
        await db.tenant.create({
          data: {
            id: input.id,
            slug: input.slug,
            name: input.name,
            description: input.description,
          },
        });
      });
      await withScope({ type: "tenant", tenantId: input.id }, async (db) => {
        await db.membership.create({
          data: { id: createId("member"), tenantId: input.id, userId: input.ownerId, role: "owner" },
        });
        await db.roleAssignment.create({
          data: {
            id: createId("role"),
            tenantId: input.id,
            userId: input.ownerId,
            role: "owner",
            organizationId: null,
          },
        });
      });
      await withScope({ type: "user", userId: input.ownerId }, async (db) => {
        const profile = await db.userProfile.findFirst();
        if (!profile) {
          await db.userProfile.create({
            data: { userId: input.ownerId, displayName: "", activeTenantId: input.id },
          });
          return;
        }
        await db.userProfile.updateMany({ where: {}, data: { activeTenantId: input.id } });
      });
    },
    async listForUser(userId) {
      const memberships = await withScope({ type: "user", userId }, async (db) => db.membership.findMany());
      const roles = await withScope({ type: "user", userId }, async (db) => db.roleAssignment.findMany());
      const communities: CommunitySummary[] = [];
      for (const membership of memberships) {
        const tenantId = text(membership.tenantId);
        const tenant = await withScope({ type: "tenant", tenantId }, async (db) => db.tenant.findFirst());
        if (!tenant) {
          continue;
        }
        communities.push({
          id: text(tenant.id),
          slug: text(tenant.slug),
          name: text(tenant.name),
          description: text(tenant.description),
          roles: roles
            .filter((role) => role.tenantId === tenantId && !role.organizationId)
            .map((role) => text(role.role)),
        });
      }
      return communities;
    },
    async setActiveTenant(userId, tenantId) {
      await withScope({ type: "user", userId }, async (db) => {
        await db.userProfile.updateMany({ where: {}, data: { activeTenantId: tenantId } });
      });
    },
    async createOrganization(input) {
      const created = await withScope({ type: "tenant", tenantId: input.tenantId }, async (db) =>
        db.organization.create({ data: input }),
      );
      return created as OrganizationRecord;
    },
    async listOrganizations(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.organization.findMany());
      return rows.map((row) => ({
        id: text(row.id),
        tenantId: text(row.tenantId),
        name: text(row.name),
        slug: text(row.slug),
      }));
    },
    async listRoles(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.roleAssignment.findMany());
      return rows.map((row) => ({
        userId: text(row.userId),
        role: text(row.role),
        organizationId: typeof row.organizationId === "string" ? row.organizationId : null,
      }));
    },
    async assignRole(input) {
      await withScope({ type: "tenant", tenantId: input.tenantId }, async (db) => {
        await db.roleAssignment.create({ data: input });
        if (!input.organizationId) {
          await db.membership.updateMany({
            where: { userId: input.userId },
            data: { role: input.role },
          });
        }
      });
    },
  };
}
