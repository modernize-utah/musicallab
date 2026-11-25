import { TenantScopeError } from "@/server/tenancy/errors";
import { assertTenantId } from "@/server/tenancy/tenant-id";

export type Actor = {
  tenantId: string | null;
  userId: string | null;
  email: string | null;
  method: "api-key" | "session";
};

export function requireTenant(actor: Actor): string {
  if (!actor.tenantId) {
    throw new TenantScopeError("select a tenant");
  }
  assertTenantId(actor.tenantId);
  return actor.tenantId;
}
