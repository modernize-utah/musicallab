import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export function httpError(error: unknown) {
  if (error instanceof ValidationError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof TenantScopeError) {
    return Response.json({ error: error.message }, { status: 403 });
  }
  throw error;
}
