import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";

/** Two producer tenants. Isolation tests read tenant A's data as tenant B and expect nothing back. */
export const TENANT_A = "tenant_alpha";
export const TENANT_B = "tenant_bravo";
export { PLATFORM_TENANT_ID };

export function sessionActor(userId: string, tenantId: string | null = TENANT_A, email: string | null = null): Actor {
  return { tenantId, userId, email, method: "session" };
}

export function apiKeyActor(tenantId: string): Actor {
  return { tenantId, userId: null, email: null, method: "api-key" };
}

/**
 * Default credentials for `createTestApi`. The key is sent as `x-api-key`; each maps to one actor.
 * `user_a` and `user_b` sit in different tenants so a test can check isolation without extra setup.
 */
export const DEFAULT_KEYS: Record<string, Actor> = {
  wak_a: sessionActor("user_a", TENANT_A),
  wak_b: sessionActor("user_b", TENANT_B),
  wak_staff: sessionActor("user_staff", PLATFORM_TENANT_ID),
  wak_tenant_a: apiKeyActor(TENANT_A),
  wak_tenant_b: apiKeyActor(TENANT_B),
};
