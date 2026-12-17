import { TenantScopeError } from "@/server/tenancy/errors";
import { requireFindFirst, requireHash, TOKEN, withWhere } from "@/server/tenancy/scope/helpers";
import type { ScopeHandlers } from "@/server/tenancy/scope/types";

/** Single-row lookups by a secret: API keys, invites, feed and check-in tokens, payments, files. */
export const tokenModes: Pick<ScopeHandlers, "api-key" | "invite" | "calendar" | "check-in" | "payment" | "asset"> = {
  "api-key"(mode, model, operation, args) {
    requireHash(mode.hash, "Invalid API key hash");
    requireFindFirst(model, operation, ["ApiKey"], "API key lookup can only read an API key");
    return withWhere(args, { hash: mode.hash, revokedAt: null });
  },

  invite(mode, model, operation, args) {
    requireHash(mode.tokenHash, "Invalid invite hash");
    requireFindFirst(model, operation, ["ProdInvite"], "Invite lookup can only read an invite");
    return withWhere(args, { tokenHash: mode.tokenHash });
  },

  calendar(mode, model, operation, args) {
    requireHash(mode.tokenHash, "Invalid calendar token");
    requireFindFirst(model, operation, ["ProdCalendarToken"], "Calendar lookup can only read a feed token");
    return withWhere(args, { tokenHash: mode.tokenHash });
  },

  "check-in"(mode, model, operation, args) {
    requireHash(mode.tokenHash, "Invalid check-in token");
    requireFindFirst(model, operation, ["ProdTicket", "ProdOrder"], "Check-in lookup can only read one ticket or order");
    const field = model === "ProdTicket" ? "checkInTokenHash" : "groupTokenHash";
    return withWhere(args, { [field]: mode.tokenHash });
  },

  payment(mode, model, operation, args) {
    if (!mode.value.trim() || mode.value.length > 200) throw new TenantScopeError("Invalid Zeffy reference");
    const message = "Payment lookup can only read one row";
    if (operation !== "findFirst") throw new TenantScopeError(message);
    if (model === "PaymentEvent") {
      if (mode.key !== "reference") throw new TenantScopeError(message);
      return withWhere(args, { reference: mode.value });
    }
    requireFindFirst(model, operation, ["LabContribution", "LabLicense", "ProdOrder"], message);
    return withWhere(args, { [mode.key === "id" ? "id" : "zeffyReference"]: mode.value });
  },

  asset(mode, model, operation, args) {
    if (!TOKEN.test(mode.assetId) && !/^[a-zA-Z0-9_-]{8,80}$/.test(mode.assetId)) {
      throw new TenantScopeError("Invalid asset id");
    }
    requireFindFirst(model, operation, ["FileAsset"], "Asset lookup can only read a file");
    return withWhere(args, { id: mode.assetId });
  },
};
