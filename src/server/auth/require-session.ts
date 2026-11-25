import { auth } from "@/auth";
import { actorFromSession } from "@/server/auth/session-actor";
import type { Actor } from "@/server/auth/actor";
import { hasDatabase } from "@/server/db/client";
import { communityRepository } from "@/server/db/community-repository";
import { profileRepository } from "@/server/db/product-repository";

export async function requireSession(options: { tenant: boolean }): Promise<Actor | Response> {
  if (!process.env.AUTH_SECRET || !hasDatabase()) {
    return Response.json({ error: "database is not configured" }, { status: 503 });
  }
  const session = await auth();
  const userId = session?.user?.id ?? null;
  let activeTenantId: string | null = null;
  if (userId) {
    const profile = await profileRepository().get(userId);
    activeTenantId = profile?.activeTenantId ?? null;
    if (activeTenantId) {
      const communities = await communityRepository().listForUser(userId);
      if (!communities.some((community) => community.id === activeTenantId)) {
        activeTenantId = null;
      }
    }
  }
  const resolved = actorFromSession(
    { userId, email: session?.user?.email ?? null, activeTenantId },
    { requireTenant: options.tenant },
  );
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: resolved.status });
  }
  return resolved.actor;
}

export function isResponse(value: Actor | Response): value is Response {
  return value instanceof Response;
}
