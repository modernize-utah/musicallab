import { TenantScopeError } from "@/server/tenancy/errors";
import { assertTenantSlug } from "@/server/tenancy/tenant-id";
import { mergeWhere, requireFindFirst, requireRead, withWhere } from "@/server/tenancy/scope/helpers";
import type { ScopeArgs, ScopeHandlers } from "@/server/tenancy/scope/types";

const PUBLIC_BRAND_SELECT = {
  slug: true,
  name: true,
  brandPrimary: true,
  brandPrimaryForeground: true,
  logoUrl: true,
  radius: true,
} as const;

const LISTED = { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } };

type PublicRead = { filter: Record<string, unknown>; select: Record<string, boolean>; drop?: string[] };

/**
 * Applies a public read: the filter is forced, the columns are limited, and any caller filter on
 * the forced fields is dropped so it cannot widen the read.
 */
function publicRead(args: ScopeArgs, read: PublicRead): ScopeArgs {
  const where = { ...(args.where ?? {}) };
  for (const field of read.drop ?? []) delete where[field];
  return { ...args, where: mergeWhere(read.filter, where), select: { ...read.select } };
}

function readFrom(reads: Record<string, PublicRead>, model: string, operation: string, message: string, args: ScopeArgs) {
  requireRead(operation, message);
  const read = reads[model];
  if (!read) throw new TenantScopeError(message);
  return publicRead(args, read);
}

const pitchReads: Record<string, PublicRead> = {
  Pitch: {
    filter: { status: "published" },
    select: { id: true, title: true, premise: true, outline: true, storyline: true, slug: true, status: true, publishedAt: true },
  },
  PitchRating: { filter: { pitch: { status: "published" } }, select: { pitchId: true, score: true } },
  PitchMaterial: {
    filter: { pitch: { status: "published" } },
    select: { id: true, pitchId: true, kind: true, title: true, body: true, url: true, pathname: true, contentType: true, position: true },
  },
};

const campaignReads: Record<string, PublicRead> = {
  LabCampaign: {
    filter: { status: "published" },
    drop: ["status"],
    select: { id: true, projectId: true, goalCents: true, story: true, status: true, publishedAt: true },
  },
  LabPackage: {
    filter: { campaign: { status: "published" } },
    select: { id: true, campaignId: true, name: true, priceCents: true, inventory: true, position: true },
  },
  LabPackagePerk: {
    filter: { package: { campaign: { status: "published" } } },
    select: { id: true, packageId: true, perkType: true, quantity: true },
  },
  LabContribution: {
    filter: { status: "paid", campaign: { status: "published" } },
    drop: ["userId", "status"],
    select: { campaignId: true, packageId: true, amountCents: true, status: true },
  },
};

const catalogReads: Record<string, PublicRead> = {
  LabProject: {
    filter: LISTED,
    drop: ["publicAvailable", "catalogStatus"],
    select: { id: true, title: true, slug: true, catalogStatus: true, publicAvailable: true, pitchId: true },
  },
  LabTerms: {
    filter: { ownerConfirmed: true, pmConfirmed: true, project: LISTED },
    drop: ["ownerConfirmed", "pmConfirmed"],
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
  },
  LabProjectVersion: { filter: { project: LISTED }, select: { id: true, projectId: true, number: true } },
  Pitch: { filter: { labProject: LISTED }, select: { id: true, premise: true } },
};

const PROGRAM_SELECT = {
  id: true,
  tenantId: true,
  licenseId: true,
  mode: true,
  publicToken: true,
  accent: true,
  font: true,
  coverPathname: true,
  uploadPathname: true,
  updatedAt: true,
};

/** Signed-out reads of published or listed content. Each one limits the columns it returns. */
export const publicModes: Pick<
  ScopeHandlers,
  "slug" | "public-platform" | "public-pitch" | "public-campaign" | "public-catalog" | "program"
> = {
  slug(mode, model, operation, args) {
    assertTenantSlug(mode.slug);
    requireFindFirst(model, operation, ["Tenant"], "Public brand lookup can only read a tenant brand");
    return { ...withWhere(args, { slug: mode.slug }), select: { ...PUBLIC_BRAND_SELECT } };
  },

  "public-platform"(_mode, model, operation, args) {
    requireFindFirst(model, operation, ["Tenant"], "The public platform read can only read the platform tenant");
    return { ...withWhere(args, { kind: "platform" }), select: { name: true, slug: true, description: true } };
  },

  "public-pitch": (_mode, model, operation, args) =>
    readFrom(pitchReads, model, operation, "The public pitch read can only read a published pitch", args),

  "public-campaign": (_mode, model, operation, args) =>
    readFrom(campaignReads, model, operation, "The public campaign read can only read a published campaign", args),

  "public-catalog": (_mode, model, operation, args) =>
    readFrom(catalogReads, model, operation, "The public catalog can only read a listed show", args),

  program(mode, model, operation, args) {
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(mode.token)) throw new TenantScopeError("Invalid program token");
    if (model === "User" || model === "UserProfile" || model === "ProdAssignment" || model === "Membership") {
      throw new TenantScopeError("A public program cannot include a private profile");
    }
    requireFindFirst(model, operation, ["ProdProgram"], "A public program can only be opened by its link");
    return { ...withWhere(args, { publicToken: mode.token }), select: { ...PROGRAM_SELECT } };
  },
};
