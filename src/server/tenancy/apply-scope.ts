import { TenantScopeError } from "@/server/tenancy/errors";
import { assertTenantId, assertTenantSlug, assertUserId } from "@/server/tenancy/tenant-id";

export type ScopeMode =
  | { type: "tenant"; tenantId: string }
  | { type: "slug"; slug: string }
  | { type: "api-key"; hash: string }
  | { type: "provision"; tenantId: string }
  | { type: "user"; userId: string; email?: string }
  | { type: "public-listed" }
  | { type: "public-token"; token: string }
  | { type: "public-project"; projectId: string; access: "listed" | { token: string } }
  | { type: "invite"; tokenHash: string }
  | { type: "asset"; assetId: string }
  | { type: "public-platform" }
  | { type: "public-pitch" }
  | { type: "public-campaign" }
  | { type: "public-catalog" }
  | { type: "calendar"; tokenHash: string };

export type ScopeArgs = {
  where?: Record<string, unknown>;
  data?: unknown;
  select?: Record<string, boolean>;
};

const TENANT_MODELS = new Set([
  "Note",
  "Membership",
  "ApiKey",
  "FileAsset",
  "Organization",
  "RoleAssignment",
  "CommunityInvite",
  "Project",
  "ProjectMembership",
  "ProjectLink",
  "ProjectPage",
  "ProjectEvent",
  "ProjectNeed",
  "NeedEvent",
  "PageNeed",
  "VolunteerProposal",
  "ProposalAvailability",
  "ProjectMessage",
  "MessageRecipient",
  "Pitch",
  "PitchMaterial",
  "PitchRating",
  "StaffDecision",
  "StaffDecisionEvent",
  "LabProject",
  "LabProjectRole",
  "LabProjectInvite",
  "LabCredit",
  "LabCharacter",
  "LabEnsemble",
  "LabLocation",
  "LabAct",
  "LabScene",
  "LabContent",
  "LabSceneLocation",
  "LabSceneCharacter",
  "LabSceneEnsemble",
  "LabSong",
  "LabSongCharacter",
  "LabSongEnsemble",
  "LabNote",
  "LabAsset",
  "LabProjectVersion",
  "LabSceneRevision",
  "LabSongRevision",
  "LabSnapAct",
  "LabSnapScene",
  "LabSnapContent",
  "LabSnapSong",
  "LabSnapCharacter",
  "LabSnapEnsemble",
  "LabSnapLocation",
  "LabSnapCredit",
  "LabSnapNote",
  "LabSnapAsset",
  "LabSnapSceneCharacter",
  "LabSnapSceneEnsemble",
  "LabSnapSceneLocation",
  "LabSnapSongCharacter",
  "LabSnapSongEnsemble",
  "LabSkillProfile",
  "LabPlan",
  "LabNeed",
  "LabMilestone",
  "LabCampaign",
  "LabPackage",
  "LabPackagePerk",
  "LabContribution",
  "LabDemoPackage",
  "LabBetaPackage",
  "LabTerms",
  "LabVettingRound",
  "LabVettingRule",
  "LabVettingReview",
  "LabVettingApproval",
  "LabLicense",
  "ProdAct",
  "ProdScene",
  "ProdContent",
  "ProdSong",
  "ProdCharacter",
  "ProdEnsemble",
  "ProdLocation",
  "ProdCredit",
  "ProdNote",
  "ProdAsset",
  "ProdSceneCharacter",
  "ProdSceneEnsemble",
  "ProdSceneLocation",
  "ProdSongCharacter",
  "ProdSongEnsemble",
  "ProdScriptOrder",
  "ProdAssignment",
  "ProdInvite",
  "ProdRelationship",
  "MinorPolicy",
  "ProdAudition",
  "ProdAuditionQuestion",
  "ProdApplication",
  "ProdApplicationAnswer",
  "ProdAuditionNote",
  "ProdCast",
  "ProdPlacement",
  "ProdEvent",
  "ProdCalendarToken",
  "ProdAnnouncement",
  "ProdNotice",
  "ProdReminderPref",
  "ProdReminderSend",
  "ProdChannel",
  "ProdChannelMember",
  "ProdChatMessage",
  "ProdOffer",
  "ProdReferralCode",
  "ProdDiscountCode",
  "ProdOrder",
  "ProdTicket",
]);

const PUBLIC_BRAND_SELECT = {
  slug: true,
  name: true,
  brandPrimary: true,
  brandPrimaryForeground: true,
  logoUrl: true,
  radius: true,
} as const;

const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;
const HASH = /^[a-f0-9]{64}$/;

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TenantScopeError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function mergeWhere(extra: Record<string, unknown>, where: Record<string, unknown> | undefined) {
  for (const [key, value] of Object.entries(extra)) {
    if (where && key in where && where[key] !== value) {
      throw new TenantScopeError("Query scope does not match the active scope");
    }
  }
  return { AND: [where ?? {}, extra] };
}

function rejectUnique(operation: string) {
  if (operation === "findUnique" || operation === "findUniqueOrThrow") {
    throw new TenantScopeError("findUnique cannot take a scope filter. Use findFirst or updateMany.");
  }
  if (operation === "update" || operation === "delete" || operation === "upsert") {
    throw new TenantScopeError("Use updateMany or deleteMany so the scope filter cannot be dropped");
  }
}

function scopeChild(tenantId: string, operation: string, args: ScopeArgs): ScopeArgs {
  if (operation === "create") {
    const data = asRecord(args.data, "Create data");
    if (data.tenantId !== undefined && data.tenantId !== tenantId) {
      throw new TenantScopeError("Create tenant does not match the active tenant");
    }
    return { ...args, data: { ...data, tenantId } };
  }

  if (operation === "createMany") {
    const rows = Array.isArray(args.data) ? args.data : [args.data];
    return {
      ...args,
      data: rows.map((row) => {
        const data = asRecord(row, "Create data");
        if (data.tenantId !== undefined && data.tenantId !== tenantId) {
          throw new TenantScopeError("Create tenant does not match the active tenant");
        }
        return { ...data, tenantId };
      }),
    };
  }

  return { ...args, where: mergeWhere({ tenantId }, args.where) };
}

function scopeOwner(
  field: string,
  value: string,
  operation: string,
  args: ScopeArgs,
): ScopeArgs {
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
  return { ...args, where: mergeWhere({ [field]: value }, args.where) };
}

export function applyScope(
  mode: ScopeMode,
  model: string,
  operation: string,
  args: ScopeArgs = {},
): ScopeArgs {
  rejectUnique(operation);

  if (mode.type === "tenant") {
    assertTenantId(mode.tenantId);
    if (model === "Tenant") {
      if (operation === "create" || operation === "createMany") {
        throw new TenantScopeError("Provision a tenant with the provision scope");
      }
      return { ...args, where: mergeWhere({ id: mode.tenantId }, args.where) };
    }
    if (!TENANT_MODELS.has(model)) {
      throw new TenantScopeError(`Model ${model} is not tenant scoped`);
    }
    return scopeChild(mode.tenantId, operation, args);
  }

  if (mode.type === "slug") {
    assertTenantSlug(mode.slug);
    if (model !== "Tenant" || operation !== "findFirst") {
      throw new TenantScopeError("Public brand lookup can only read a tenant brand");
    }
    return {
      ...args,
      where: mergeWhere({ slug: mode.slug }, args.where),
      select: { ...PUBLIC_BRAND_SELECT },
    };
  }

  if (mode.type === "api-key") {
    if (!HASH.test(mode.hash)) {
      throw new TenantScopeError("Invalid API key hash");
    }
    if (model !== "ApiKey" || operation !== "findFirst") {
      throw new TenantScopeError("API key lookup can only read an API key");
    }
    return { ...args, where: mergeWhere({ hash: mode.hash, revokedAt: null }, args.where) };
  }

  if (mode.type === "provision") {
    assertTenantId(mode.tenantId);
    if (model !== "Tenant" || operation !== "create") {
      throw new TenantScopeError("Provisioning can only create a tenant");
    }
    const data = asRecord(args.data, "Create data");
    if (data.id !== mode.tenantId) {
      throw new TenantScopeError("Provisioned tenant does not match the active scope");
    }
    return { ...args, data };
  }

  if (mode.type === "user") {
    assertUserId(mode.userId);
    if (model === "UserProfile") {
      return scopeOwner("userId", mode.userId, operation, args);
    }
    if (model === "Membership" || model === "RoleAssignment") {
      if (!operation.startsWith("find")) {
        throw new TenantScopeError("User scope can only read memberships and roles");
      }
      return { ...args, where: mergeWhere({ userId: mode.userId }, args.where) };
    }
    if (model === "GuardianLink") {
      if (operation === "create") {
        return scopeOwner("studentUserId", mode.userId, operation, args);
      }
      return {
        ...args,
        where: {
          AND: [
            args.where ?? {},
            { OR: [{ studentUserId: mode.userId }, { guardianUserId: mode.userId }] },
          ],
        },
      };
    }
    if (model === "VolunteerProposal") {
      if (operation === "updateMany") {
        const data = asRecord(args.data, "Update data");
        if (data.status === "accepted" || data.status === "declined") {
          throw new TenantScopeError("Applicants cannot decide proposals");
        }
      }
      if (operation === "create") {
        const data = asRecord(args.data, "Create data");
        if (data.source !== undefined && data.source !== "application") {
          throw new TenantScopeError("Applicants can only submit their own applications");
        }
        return scopeOwner("applicantId", mode.userId, operation, { ...args, data: { ...data, source: "application" } });
      }
      const access = mode.email
        ? { OR: [{ applicantId: mode.userId }, { guardianEmail: mode.email }] }
        : { applicantId: mode.userId };
      return { ...args, where: { AND: [args.where ?? {}, access] } };
    }
    if (model === "ProposalAvailability") {
      return scopeOwner("applicantId", mode.userId, operation, args);
    }
    if (model === "MessageRecipient" || model === "ProfileMedia") {
      return scopeOwner("userId", mode.userId, operation, args);
    }
    throw new TenantScopeError(`Model ${model} is not user scoped`);
  }

  if (mode.type === "public-listed") {
    if (model !== "Project" || !operation.startsWith("find")) {
      throw new TenantScopeError("The public list can only read published projects");
    }
    return {
      ...args,
      where: mergeWhere({ status: "published", visibility: "listed" }, args.where),
    };
  }

  if (mode.type === "public-token") {
    if (!TOKEN.test(mode.token)) {
      throw new TenantScopeError("Invalid project token");
    }
    if (model !== "Project" || operation !== "findFirst") {
      throw new TenantScopeError("A project token can only read one project");
    }
    return {
      ...args,
      where: mergeWhere(
        { publicToken: mode.token, status: "published", visibility: "unlisted" },
        args.where,
      ),
    };
  }

  if (mode.type === "public-project") {
    assertTenantId(mode.projectId);
    if (mode.access !== "listed" && !TOKEN.test(mode.access.token)) {
      throw new TenantScopeError("Invalid project token");
    }
    const readable = new Set([
      "ProjectPage",
      "ProjectLink",
      "ProjectEvent",
      "ProjectNeed",
      "NeedEvent",
      "PageNeed",
      "FileAsset",
    ]);
    if (!readable.has(model) || !operation.startsWith("find")) {
      throw new TenantScopeError("Public project scope can only read published content");
    }
    const extra: Record<string, unknown> = { projectId: mode.projectId };
    if (model === "ProjectPage") {
      extra.status = "published";
    }
    if (model === "ProjectLink" || model === "FileAsset") {
      extra.proposalId = null;
    }
    return { ...args, where: mergeWhere(extra, args.where) };
  }

  if (mode.type === "public-pitch") {
    if (!operation.startsWith("find")) {
      throw new TenantScopeError("The public pitch read can only read a published pitch");
    }
    if (model === "Pitch") {
      return {
        ...args,
        where: mergeWhere({ status: "published" }, args.where),
        select: {
          id: true,
          title: true,
          premise: true,
          outline: true,
          storyline: true,
          slug: true,
          status: true,
          publishedAt: true,
        },
      };
    }
    if (model === "PitchRating") {
      return {
        ...args,
        where: mergeWhere({ pitch: { status: "published" } }, args.where),
        select: { pitchId: true, score: true },
      };
    }
    if (model === "PitchMaterial") {
      return {
        ...args,
        where: mergeWhere({ pitch: { status: "published" } }, args.where),
        select: {
          id: true,
          pitchId: true,
          kind: true,
          title: true,
          body: true,
          url: true,
          contentType: true,
          position: true,
        },
      };
    }
    throw new TenantScopeError("The public pitch read can only read a published pitch");
  }

  if (mode.type === "public-campaign") {
    if (!operation.startsWith("find")) {
      throw new TenantScopeError("The public campaign read can only read a published campaign");
    }
    const where = { ...(args.where ?? {}) };
    if (model === "LabCampaign") {
      delete where.status;
      return {
        ...args,
        where: mergeWhere({ status: "published" }, where),
        select: { id: true, projectId: true, goalCents: true, story: true, status: true, publishedAt: true },
      };
    }
    if (model === "LabPackage") {
      return {
        ...args,
        where: mergeWhere({ campaign: { status: "published" } }, where),
        select: { id: true, campaignId: true, name: true, priceCents: true, inventory: true, position: true },
      };
    }
    if (model === "LabPackagePerk") {
      return {
        ...args,
        where: mergeWhere({ package: { campaign: { status: "published" } } }, where),
        select: { id: true, packageId: true, perkType: true, quantity: true },
      };
    }
    if (model === "LabContribution") {
      delete where.userId;
      delete where.status;
      return {
        ...args,
        where: mergeWhere({ status: "paid", campaign: { status: "published" } }, where),
        select: { campaignId: true, packageId: true, amountCents: true, status: true },
      };
    }
    throw new TenantScopeError("The public campaign read can only read a published campaign");
  }

  if (mode.type === "public-catalog") {
    if (!operation.startsWith("find")) {
      throw new TenantScopeError("The public catalog can only read a listed show");
    }
    const where = { ...(args.where ?? {}) };
    if (model === "LabProject") {
      delete where.publicAvailable;
      delete where.catalogStatus;
      return {
        ...args,
        where: mergeWhere(
          { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } },
          where,
        ),
        select: {
          id: true,
          title: true,
          slug: true,
          catalogStatus: true,
          publicAvailable: true,
          pitchId: true,
        },
      };
    }
    if (model === "LabTerms") {
      delete where.ownerConfirmed;
      delete where.pmConfirmed;
      return {
        ...args,
        where: mergeWhere(
          {
            ownerConfirmed: true,
            pmConfirmed: true,
            project: { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } },
          },
          where,
        ),
        select: {
          id: true,
          projectId: true,
          versionId: true,
          kind: true,
          licensePriceCents: true,
          restrictions: true,
          minProductions: true,
          maxProductions: true,
        },
      };
    }
    if (model === "LabProjectVersion") {
      return {
        ...args,
        where: mergeWhere(
          { project: { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } } },
          where,
        ),
        select: { id: true, projectId: true, number: true },
      };
    }
    if (model === "Pitch") {
      return {
        ...args,
        where: mergeWhere(
          { labProject: { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } } },
          where,
        ),
        select: { id: true, premise: true },
      };
    }
    throw new TenantScopeError("The public catalog can only read a listed show");
  }

  if (mode.type === "public-platform") {
    if (model !== "Tenant" || operation !== "findFirst") {
      throw new TenantScopeError("The public platform read can only read the platform tenant");
    }
    return {
      ...args,
      where: mergeWhere({ kind: "platform" }, args.where),
      select: { name: true, slug: true, description: true },
    };
  }

  if (mode.type === "calendar") {
    if (!HASH.test(mode.tokenHash)) {
      throw new TenantScopeError("Invalid calendar token");
    }
    if (model !== "ProdCalendarToken" || operation !== "findFirst") {
      throw new TenantScopeError("Calendar lookup can only read a feed token");
    }
    return { ...args, where: mergeWhere({ tokenHash: mode.tokenHash }, args.where) };
  }

  if (mode.type === "invite") {
    if (!HASH.test(mode.tokenHash)) {
      throw new TenantScopeError("Invalid invite hash");
    }
    if ((model !== "CommunityInvite" && model !== "ProdInvite") || operation !== "findFirst") {
      throw new TenantScopeError("Invite lookup can only read an invite");
    }
    return { ...args, where: mergeWhere({ tokenHash: mode.tokenHash }, args.where) };
  }

  if (!TOKEN.test(mode.assetId) && !/^[a-zA-Z0-9_-]{8,80}$/.test(mode.assetId)) {
    throw new TenantScopeError("Invalid asset id");
  }
  if (model !== "FileAsset" || operation !== "findFirst") {
    throw new TenantScopeError("Asset lookup can only read a file");
  }
  return { ...args, where: mergeWhere({ id: mode.assetId, proposalId: null }, args.where) };
}
