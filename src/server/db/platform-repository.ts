import { withScope } from "@/server/db/scoped";
import type { PlatformRepository } from "@/server/platform/platform-service";
import { PLATFORM_TENANT_ID, type TenantKind } from "@/server/platform/platform-tenant";
import { TenantScopeError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

function kindOf(value: unknown): TenantKind | null {
  if (value === "platform" || value === "producer") {
    return value;
  }
  return null;
}

export function platformRepository(): PlatformRepository {
  return {
    async findMembership(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.membership.findFirst({ where: { userId } }),
      );
      if (!row) {
        return null;
      }
      return { tenantId: text(row.tenantId), userId: text(row.userId), role: text(row.role) };
    },
    async createMembership(input) {
      if (input.tenantId !== PLATFORM_TENANT_ID) {
        throw new TenantScopeError("platform memberships belong to Musical Lab");
      }
      await withScope({ type: "tenant", tenantId: input.tenantId }, async (db) => {
        await db.membership.create({
          data: { id: createId("member"), tenantId: input.tenantId, userId: input.userId, role: input.role },
        });
      });
    },
    async setRole(tenantId, userId, role) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.membership.updateMany({ where: { userId }, data: { role } });
      });
    },
    async activeTenant(userId) {
      const profile = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return typeof profile?.activeTenantId === "string" ? profile.activeTenantId : null;
    },
    async setActiveTenant(userId, tenantId) {
      // One statement: two first requests from a new user both create the profile otherwise.
      await withScope({ type: "user", userId }, async (db) => {
        await db.$executeRaw`
          INSERT INTO "user_profiles" ("user_id", "active_tenant_id") VALUES (${userId}, ${tenantId})
          ON CONFLICT ("user_id") DO UPDATE SET "active_tenant_id" = EXCLUDED."active_tenant_id"`;
      });
    },
    async tenantKind(tenantId) {
      const tenant = await withScope({ type: "tenant", tenantId }, async (db) => db.tenant.findFirst());
      return kindOf(tenant?.kind);
    },
  };
}
