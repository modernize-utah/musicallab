import type { Actor } from "@/server/auth/actor";

export type SessionClaims = {
  userId: string | null;
  email: string | null;
  activeTenantId: string | null;
};

export type SessionActorResult =
  | { ok: true; actor: Actor }
  | { ok: false; status: 401 | 409; error: string };

export function actorFromSession(
  claims: SessionClaims,
  options: { requireTenant: boolean },
): SessionActorResult {
  if (!claims.userId) {
    return { ok: false, status: 401, error: "unauthorized" };
  }
  if (options.requireTenant && !claims.activeTenantId) {
    return { ok: false, status: 409, error: "select a tenant" };
  }
  return {
    ok: true,
    actor: {
      tenantId: claims.activeTenantId,
      userId: claims.userId,
      email: claims.email,
      method: "session",
    },
  };
}
