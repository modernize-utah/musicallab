import { TenantScopeError } from "@/server/tenancy/errors";
import type { ScopeArgs } from "@/server/tenancy/scope/types";

export const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;
export const HASH = /^[a-f0-9]{64}$/;

export function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TenantScopeError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

/** ANDs the scope filter onto the caller's filter. A caller value that contradicts the scope is rejected. */
export function mergeWhere(extra: Record<string, unknown>, where: Record<string, unknown> | undefined) {
  for (const [key, value] of Object.entries(extra)) {
    if (where && key in where && where[key] !== value) {
      throw new TenantScopeError("Query scope does not match the active scope");
    }
  }
  return { AND: [where ?? {}, extra] };
}

export function withWhere(args: ScopeArgs, extra: Record<string, unknown>): ScopeArgs {
  return { ...args, where: mergeWhere(extra, args.where) };
}

/** Unique operations cannot carry an extra filter, so the scope would be dropped. */
export function rejectUnique(operation: string) {
  if (operation === "findUnique" || operation === "findUniqueOrThrow") {
    throw new TenantScopeError("findUnique cannot take a scope filter. Use findFirst or updateMany.");
  }
  if (operation === "update" || operation === "delete" || operation === "upsert") {
    throw new TenantScopeError("Use updateMany or deleteMany so the scope filter cannot be dropped");
  }
}

export function requireRead(operation: string, message: string) {
  if (!operation.startsWith("find")) throw new TenantScopeError(message);
}

/** Allows exactly one `findFirst` on one of the given models. */
export function requireFindFirst(model: string, operation: string, models: string[], message: string) {
  if (!models.includes(model) || operation !== "findFirst") throw new TenantScopeError(message);
}

export function requireHash(value: string, message: string) {
  if (!HASH.test(value)) throw new TenantScopeError(message);
}

export function scopeChild(tenantId: string, operation: string, args: ScopeArgs): ScopeArgs {
  const stamp = (row: unknown) => {
    const data = asRecord(row, "Create data");
    if (data.tenantId !== undefined && data.tenantId !== tenantId) {
      throw new TenantScopeError("Create tenant does not match the active tenant");
    }
    return { ...data, tenantId };
  };
  if (operation === "create") return { ...args, data: stamp(args.data) };
  if (operation === "createMany") {
    const rows = Array.isArray(args.data) ? args.data : [args.data];
    return { ...args, data: rows.map(stamp) };
  }
  return withWhere(args, { tenantId });
}

export function scopeOwner(field: string, value: string, operation: string, args: ScopeArgs): ScopeArgs {
  if (operation === "create") {
    const data = asRecord(args.data, "Create data");
    if (data[field] !== undefined && data[field] !== value) {
      throw new TenantScopeError("Create user does not match the active user");
    }
    return { ...args, data: { ...data, [field]: value } };
  }
  if (operation === "createMany") {
    throw new TenantScopeError("User scope does not allow createMany");
  }
  return withWhere(args, { [field]: value });
}
