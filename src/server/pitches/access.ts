import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError } from "@/lib/errors";

export type PlatformAccess = { role: "staff" | "member"; userId: string | null };

export type MembershipLookup = (userId: string) => Promise<{ role: string } | null>;

/**
 * Resolves the actor's platform role. A signed-in person is enrolled first through
 * `ensureMember`, so their first visit to pitches does not fail.
 */
export async function platformAccess(
  actor: Actor,
  membership: MembershipLookup,
  ensureMember?: (actor: Actor) => Promise<unknown>,
): Promise<PlatformAccess> {
  if (actor.method === "api-key") {
    if (actor.tenantId !== PLATFORM_TENANT_ID) {
      throw new TenantScopeError("platform membership required");
    }
    return { role: "staff", userId: actor.userId };
  }
  if (!actor.userId) {
    throw new TenantScopeError("platform membership required");
  }
  await ensureMember?.(actor);
  const found = await membership(actor.userId);
  if (!found || (found.role !== "member" && found.role !== "staff")) {
    throw new TenantScopeError("platform membership required");
  }
  return { role: found.role === "staff" ? "staff" : "member", userId: actor.userId };
}
