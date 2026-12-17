export type ScopeMode =
  | { type: "tenant"; tenantId: string }
  | { type: "slug"; slug: string }
  | { type: "api-key"; hash: string }
  | { type: "provision"; tenantId: string }
  | { type: "user"; userId: string; email?: string }
  | { type: "invite"; tokenHash: string }
  | { type: "asset"; assetId: string }
  | { type: "public-platform" }
  | { type: "public-pitch" }
  | { type: "public-campaign" }
  | { type: "public-catalog" }
  | { type: "calendar"; tokenHash: string }
  | { type: "check-in"; tokenHash: string }
  | { type: "payment"; key: "id" | "reference"; value: string }
  | { type: "program"; token: string };

export type ScopeArgs = {
  where?: Record<string, unknown>;
  data?: unknown;
  select?: Record<string, boolean>;
};

export type ScopeHandler<M extends ScopeMode = ScopeMode> = (
  mode: M,
  model: string,
  operation: string,
  args: ScopeArgs,
) => ScopeArgs;

export type ScopeHandlers = { [K in ScopeMode["type"]]: ScopeHandler<Extract<ScopeMode, { type: K }>> };
