import type { Actor } from "@/server/auth/actor";
import { hashApiKey, readCredential } from "@/server/auth/credentials";

export type AuthDependencies = {
  findApiKey: (hash: string) => Promise<{ tenantId: string } | null>;
};

export async function authenticateRequest(
  request: Request,
  deps: AuthDependencies,
): Promise<Actor | null> {
  const credential = readCredential(request.headers);
  if (!credential) {
    return null;
  }

  const record = await deps.findApiKey(hashApiKey(credential.token));
  if (!record) {
    return null;
  }
  return { tenantId: record.tenantId, userId: null, email: null, method: "api-key" };
}
