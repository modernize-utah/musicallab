import { rejectUnique } from "@/server/tenancy/scope/helpers";
import { memberModes } from "@/server/tenancy/scope/member-modes";
import { publicModes } from "@/server/tenancy/scope/public-modes";
import { tokenModes } from "@/server/tenancy/scope/token-modes";
import type { ScopeArgs, ScopeHandler, ScopeHandlers, ScopeMode } from "@/server/tenancy/scope/types";

export type { ScopeArgs, ScopeMode };

const handlers: ScopeHandlers = { ...memberModes, ...publicModes, ...tokenModes };

/**
 * Rewrites a Prisma query so it can only touch rows the scope allows. Every scoped query passes
 * through here; an operation the scope does not allow throws TenantScopeError.
 */
export function applyScope(mode: ScopeMode, model: string, operation: string, args: ScopeArgs = {}): ScopeArgs {
  rejectUnique(operation);
  const handler = handlers[mode.type] as ScopeHandler;
  return handler(mode, model, operation, args);
}
