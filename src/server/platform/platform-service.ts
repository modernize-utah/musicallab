import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID, type TenantKind } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type PlatformMembership = {
  tenantId: string;
  userId: string;
  role: string;
};

export type PlatformRepository = {
  findMembership(tenantId: string, userId: string): Promise<PlatformMembership | null>;
  createMembership(input: PlatformMembership): Promise<void>;
  setRole(tenantId: string, userId: string, role: string): Promise<void>;
  activeTenant(userId: string): Promise<string | null>;
  setActiveTenant(userId: string, tenantId: string): Promise<void>;
  tenantKind(tenantId: string): Promise<TenantKind | null>;
};

export type PlatformService = {
  ensureMember(actor: Actor): Promise<{ role: string }>;
  grantStaff(actor: Actor, userId: string): Promise<{ userId: string }>;
  requireStaff(actor: Actor): Promise<void>;
  /** Like requireStaff, but answers instead of throwing. */
  isStaff(actor: Actor): Promise<boolean>;
  /** True when the user is a platform member or staff. */
  isMember(userId: string): Promise<boolean>;
  me(actor: Actor): Promise<{ role: string | null; tenantKind: TenantKind }>;
};

function assertPlatformMembership(membership: PlatformMembership) {
  if (membership.tenantId !== PLATFORM_TENANT_ID) {
    throw new TenantScopeError("membership is not on the platform");
  }
}

async function platformStaff(actor: Actor, repository: PlatformRepository) {
  if (actor.method === "api-key" && actor.tenantId === PLATFORM_TENANT_ID) {
    return true;
  }
  if (!actor.userId) {
    return false;
  }
  const membership = await repository.findMembership(PLATFORM_TENANT_ID, actor.userId);
  if (!membership) {
    return false;
  }
  assertPlatformMembership(membership);
  return membership.role === "staff";
}

export function createPlatformService(repository: PlatformRepository): PlatformService {
  return {
    async ensureMember(actor) {
      if (!actor.userId) {
        throw new ValidationError("Sign in is required");
      }
      const existing = await repository.findMembership(PLATFORM_TENANT_ID, actor.userId);
      if (existing) {
        assertPlatformMembership(existing);
      } else {
        await repository.createMembership({
          tenantId: PLATFORM_TENANT_ID,
          userId: actor.userId,
          role: "member",
        });
      }
      const active = await repository.activeTenant(actor.userId);
      if (!active) {
        await repository.setActiveTenant(actor.userId, PLATFORM_TENANT_ID);
      }
      return { role: existing?.role ?? "member" };
    },
    async grantStaff(actor, userId) {
      if (!userId) {
        throw new ValidationError("A user is required");
      }
      if (!(await platformStaff(actor, repository))) {
        throw new TenantScopeError("staff required");
      }
      const existing = await repository.findMembership(PLATFORM_TENANT_ID, userId);
      if (existing) {
        assertPlatformMembership(existing);
        if (existing.role !== "staff") {
          await repository.setRole(PLATFORM_TENANT_ID, userId, "staff");
        }
      } else {
        await repository.createMembership({
          tenantId: PLATFORM_TENANT_ID,
          userId,
          role: "staff",
        });
      }
      return { userId };
    },
    async requireStaff(actor) {
      if (!(await platformStaff(actor, repository))) {
        throw new TenantScopeError("staff required");
      }
    },
    async isStaff(actor) {
      try {
        return await platformStaff(actor, repository);
      } catch (error) {
        if (error instanceof TenantScopeError) return false;
        throw error;
      }
    },
    async isMember(userId) {
      const membership = await repository.findMembership(PLATFORM_TENANT_ID, userId);
      return membership?.role === "member" || membership?.role === "staff";
    },
    async me(actor) {
      if (!actor.tenantId) {
        throw new TenantScopeError("select a tenant");
      }
      const tenantKind = await repository.tenantKind(actor.tenantId);
      if (tenantKind !== "platform") {
        return { role: null, tenantKind: "producer" };
      }
      if (!actor.userId) {
        return { role: null, tenantKind: "platform" };
      }
      const membership = await repository.findMembership(PLATFORM_TENANT_ID, actor.userId);
      if (membership) {
        assertPlatformMembership(membership);
      }
      return { role: membership?.role ?? null, tenantKind: "platform" };
    },
  };
}
