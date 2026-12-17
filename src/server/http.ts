import { NotFoundError, TenantScopeError, UnavailableError, ValidationError } from "@/lib/errors";

const STATUS: Array<[new (...args: never[]) => Error, number]> = [
  [ValidationError, 400],
  [TenantScopeError, 403],
  [NotFoundError, 404],
  [UnavailableError, 503],
];

export function errorStatus(error: unknown): number | null {
  for (const [type, status] of STATUS) {
    if (error instanceof type) return status;
  }
  return null;
}

export function httpError(error: unknown) {
  const status = errorStatus(error);
  if (status === null) throw error;
  return Response.json({ error: (error as Error).message }, { status });
}
