import { TenantScopeError } from "@/server/tenancy/errors";
import { assertTenantId, assertUserId } from "@/server/tenancy/tenant-id";
import { asRecord, scopeChild, scopeOwner, withWhere } from "@/server/tenancy/scope/helpers";
import { TENANT_MODELS } from "@/server/tenancy/scope/models";
import type { ScopeHandlers } from "@/server/tenancy/scope/types";

/** Scopes for a signed-in tenant, a signed-in person, and tenant provisioning. */
export const memberModes: Pick<ScopeHandlers, "tenant" | "user" | "provision"> = {
  tenant(mode, model, operation, args) {
    assertTenantId(mode.tenantId);
    if (model === "Tenant") {
      if (operation === "create" || operation === "createMany") {
        throw new TenantScopeError("Provision a tenant with the provision scope");
      }
      return withWhere(args, { id: mode.tenantId });
    }
    if (!TENANT_MODELS.has(model)) {
      throw new TenantScopeError(`Model ${model} is not tenant scoped`);
    }
    return scopeChild(mode.tenantId, operation, args);
  },

  user(mode, model, operation, args) {
    assertUserId(mode.userId);
    if (model === "UserProfile" || model === "ProfileMedia") {
      return scopeOwner("userId", mode.userId, operation, args);
    }
    if (model === "Membership" || model === "RoleAssignment") {
      if (!operation.startsWith("find")) {
        throw new TenantScopeError("User scope can only read memberships and roles");
      }
      return withWhere(args, { userId: mode.userId });
    }
    throw new TenantScopeError(`Model ${model} is not user scoped`);
  },

  provision(mode, model, operation, args) {
    assertTenantId(mode.tenantId);
    if (model !== "Tenant" || operation !== "create") {
      throw new TenantScopeError("Provisioning can only create a tenant");
    }
    const data = asRecord(args.data, "Create data");
    if (data.id !== mode.tenantId) {
      throw new TenantScopeError("Provisioned tenant does not match the active scope");
    }
    return { ...args, data };
  },
};
