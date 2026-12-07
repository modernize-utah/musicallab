import { createId, withScope } from "@/server/db/scoped";
import type { PlatformRepository } from "@/server/platform/platform-service";
import { PLATFORM_TENANT_ID, type TenantKind } from "@/server/platform/platform-tenant";
import { TenantScopeError } from "@/server/tenancy/errors";

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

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
      await withScope({ type: "user", userId }, async (db) => {
        const profile = await db.userProfile.findFirst();
        if (!profile) {
          await db.userProfile.create({
            data: { userId, displayName: "", activeTenantId: tenantId },
          });
          return;
        }
        await db.userProfile.updateMany({ where: {}, data: { activeTenantId: tenantId } });
      });
    },
    async tenantKind(tenantId) {
      const tenant = await withScope({ type: "tenant", tenantId }, async (db) => db.tenant.findFirst());
      return kindOf(tenant?.kind);
    },
  };
}
