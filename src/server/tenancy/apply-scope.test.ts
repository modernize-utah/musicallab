import { applyScope } from "@/server/tenancy/apply-scope";
import { TenantScopeError } from "@/server/tenancy/errors";

const tenant = { type: "tenant", tenantId: "tenant_acme" } as const;

describe("applyScope", () => {
  it("forces the active tenant onto reads and writes", () => {
    expect(applyScope(tenant, "Note", "findMany", { where: { title: "Hello" } }).where).toEqual({
      AND: [{ title: "Hello" }, { tenantId: "tenant_acme" }],
    });

    expect(applyScope(tenant, "Note", "create", { data: { title: "Hello" } }).data).toEqual({
      title: "Hello",
      tenantId: "tenant_acme",
    });
  });

  it("rejects a query that names a different tenant", () => {
    expect(() =>
      applyScope(tenant, "Note", "findMany", { where: { tenantId: "tenant_other" } }),
    ).toThrow(TenantScopeError);
  });

  it("rejects unique lookups that cannot carry a tenant filter", () => {
    expect(() => applyScope(tenant, "Note", "findUnique", { where: { id: "note_1" } })).toThrow(
      TenantScopeError,
    );
    expect(() => applyScope(tenant, "Note", "update", { where: { id: "note_1" } })).toThrow(
      TenantScopeError,
    );
  });

  it("limits a public slug lookup to brand fields", () => {
    const scoped = applyScope({ type: "slug", slug: "acme" }, "Tenant", "findFirst", {});
    expect(scoped.where).toEqual({ AND: [{}, { slug: "acme" }] });
    expect(scoped.select).toEqual({
      slug: true,
      name: true,
      brandPrimary: true,
      brandPrimaryForeground: true,
      logoUrl: true,
      radius: true,
    });
    expect(scoped.select).not.toHaveProperty("clerkOrganizationId");
  });

  it("keeps a producer query off the platform tenant memberships", () => {
    const scoped = applyScope({ type: "tenant", tenantId: "tenant_school" }, "Membership", "findMany", {});
    expect(scoped.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(scoped.where)).not.toContain("tenant_musical_lab");
  });

  it("keeps another tenant off pitches and hides drafts from the public", () => {
    const scoped = applyScope({ type: "tenant", tenantId: "tenant_school" }, "Pitch", "findMany", {});
    expect(scoped.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(scoped.where)).not.toContain("tenant_musical_lab");

    const published = applyScope({ type: "public-pitch" }, "Pitch", "findFirst", { where: { slug: "show" } });
    expect(published.where).toEqual({ AND: [{ slug: "show" }, { status: "published" }] });
    expect(published.select).not.toHaveProperty("ownerUserId");
    expect(() => applyScope({ type: "public-pitch" }, "Pitch", "findFirst", { where: { status: "draft" } })).toThrow(
      TenantScopeError,
    );
    expect(() => applyScope({ type: "public-pitch" }, "Membership", "findMany", {})).toThrow(TenantScopeError);

    const producerRatings = applyScope({ type: "tenant", tenantId: "tenant_school" }, "PitchRating", "findMany", {});
    expect(producerRatings.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerRatings.where)).not.toContain("tenant_musical_lab");
    const publicRatings = applyScope({ type: "public-pitch" }, "PitchRating", "findMany", {
      where: { pitchId: "pitch_show" },
      select: { userId: true, score: true },
    });
    expect(publicRatings.where).toEqual({
      AND: [{ pitchId: "pitch_show" }, { pitch: { status: "published" } }],
    });
    expect(publicRatings.select).toEqual({ pitchId: true, score: true });
    expect(publicRatings.select).not.toHaveProperty("userId");
    expect(() =>
      applyScope({ type: "public-pitch" }, "PitchRating", "findMany", { where: { pitch: { status: "draft" } } }),
    ).toThrow(TenantScopeError);

    const producerDecisions = applyScope({ type: "tenant", tenantId: "tenant_school" }, "StaffDecision", "findMany", {});
    expect(producerDecisions.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerDecisions.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "StaffDecision", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-pitch" }, "StaffDecisionEvent", "findMany", {})).toThrow(TenantScopeError);
    const producerProjects = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabProject", "findMany", {});
    expect(producerProjects.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerProjects.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabProject", "findMany", {})).toThrow(TenantScopeError);
    const producerCharacters = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabCharacter", "findMany", {});
    expect(producerCharacters.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerCharacters.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabCharacter", "findMany", {})).toThrow(TenantScopeError);
    const producerContents = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabContent", "findMany", {});
    expect(producerContents.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerContents.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabContent", "findMany", {})).toThrow(TenantScopeError);
    const producerSongs = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabSong", "findMany", {});
    expect(producerSongs.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerSongs.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabSong", "findMany", {})).toThrow(TenantScopeError);
    const producerNotes = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabNote", "findMany", {});
    expect(producerNotes.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerNotes.where)).not.toContain("tenant_musical_lab");
    const producerAssets = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabAsset", "findMany", {});
    expect(producerAssets.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerAssets.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabNote", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-pitch" }, "LabAsset", "findMany", {})).toThrow(TenantScopeError);
    const producerVersions = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabProjectVersion", "findMany", {});
    expect(producerVersions.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerVersions.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabProjectVersion", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-pitch" }, "LabSnapAsset", "findMany", {})).toThrow(TenantScopeError);
    const producerNeeds = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabNeed", "findMany", {});
    expect(producerNeeds.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerNeeds.where)).not.toContain("tenant_musical_lab");
    const producerPlans = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabPlan", "findMany", {});
    expect(producerPlans.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerPlans.where)).not.toContain("tenant_musical_lab");
    const producerReviews = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabVettingReview", "findMany", {});
    expect(producerReviews.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerReviews.where)).not.toContain("tenant_musical_lab");
    const producerPackages = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabDemoPackage", "findMany", {});
    expect(producerPackages.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerPackages.where)).not.toContain("tenant_musical_lab");
    const producerBeta = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabBetaPackage", "findMany", {});
    expect(producerBeta.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerBeta.where)).not.toContain("tenant_musical_lab");
    const producerLinks = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdRelationship", "findMany", {});
    expect(producerLinks.where).toEqual({ AND: [{}, { tenantId: "tenant_school_a" }] });
    expect(JSON.stringify(producerLinks.where)).not.toContain("tenant_school_b");
    const producerAssignments = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdAssignment", "findMany", {});
    expect(JSON.stringify(producerAssignments.where)).not.toContain("tenant_school_b");
    const media = applyScope({ type: "user", userId: "user_person_b" }, "ProfileMedia", "findMany", {});
    expect(media.where).toEqual({ AND: [{}, { userId: "user_person_b" }] });
    expect(JSON.stringify(media.where)).not.toContain("user_a");
    const producerEvents = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdEvent", "findMany", {});
    expect(producerEvents.where).toEqual({ AND: [{}, { tenantId: "tenant_school_a" }] });
    expect(JSON.stringify(producerEvents.where)).not.toContain("tenant_school_b");
    const producerApplications = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdApplication", "findMany", {});
    expect(producerApplications.where).toEqual({ AND: [{}, { tenantId: "tenant_school_a" }] });
    expect(JSON.stringify(producerApplications.where)).not.toContain("tenant_school_b");
    const auditionNotes = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdAuditionNote", "findMany", {});
    expect(JSON.stringify(auditionNotes.where)).not.toContain("tenant_school_b");
    const producerOrders = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdScriptOrder", "findMany", {});
    expect(producerOrders.where).toEqual({ AND: [{}, { tenantId: "tenant_school_a" }] });
    expect(JSON.stringify(producerOrders.where)).not.toContain("tenant_school_b");
    const producerScenes = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "ProdScene", "findMany", {});
    expect(producerScenes.where).toEqual({ AND: [{}, { tenantId: "tenant_school_a" }] });
    expect(JSON.stringify(producerScenes.where)).not.toContain("tenant_school_b");
    const platformScenes = applyScope({ type: "tenant", tenantId: "tenant_musical_lab" }, "ProdScene", "findMany", {});
    expect(platformScenes.where).toEqual({ AND: [{}, { tenantId: "tenant_musical_lab" }] });
    expect(JSON.stringify(platformScenes.where)).not.toContain("tenant_school_a");
    const canonical = applyScope({ type: "tenant", tenantId: "tenant_school_a" }, "LabScene", "findMany", {});
    expect(canonical.where).toEqual({ AND: [{}, { tenantId: "tenant_school_a" }] });
    expect(JSON.stringify(canonical.where)).not.toContain("tenant_musical_lab");
    const producerTerms = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabTerms", "findMany", {});
    expect(producerTerms.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerTerms.where)).not.toContain("tenant_musical_lab");
    const listedTerms = applyScope({ type: "public-catalog" }, "LabTerms", "findMany", {
      where: { ownerConfirmed: false, restrictions: "draft limits" },
    });
    expect(listedTerms.where).toEqual({
      AND: [
        { restrictions: "draft limits" },
        {
          ownerConfirmed: true,
          pmConfirmed: true,
          project: { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } },
        },
      ],
    });
    expect(listedTerms.select).toEqual({
      id: true,
      projectId: true,
      versionId: true,
      kind: true,
      licensePriceCents: true,
      restrictions: true,
      minProductions: true,
      maxProductions: true,
    });
    expect(listedTerms.select).not.toHaveProperty("updatedAt");
    const listedProjects = applyScope({ type: "public-catalog" }, "LabProject", "findMany", {
      where: { catalogStatus: "in_development", publicAvailable: true },
    });
    expect(listedProjects.where).toEqual({
      AND: [{}, { publicAvailable: true, catalogStatus: { in: ["beta", "final"] } }],
    });
    expect(() => applyScope({ type: "public-catalog" }, "LabNote", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-catalog" }, "LabTerms", "updateMany", {})).toThrow(TenantScopeError);
    const producerContributions = applyScope({ type: "tenant", tenantId: "tenant_school" }, "LabContribution", "findMany", {});
    expect(producerContributions.where).toEqual({ AND: [{}, { tenantId: "tenant_school" }] });
    expect(JSON.stringify(producerContributions.where)).not.toContain("tenant_musical_lab");
    expect(() => applyScope({ type: "public-pitch" }, "LabCampaign", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-pitch" }, "LabNeed", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-campaign" }, "LabNeed", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-campaign" }, "LabPlan", "findMany", {})).toThrow(TenantScopeError);
    const publishedCampaign = applyScope({ type: "public-campaign" }, "LabCampaign", "findFirst", {
      where: { status: "draft", projectId: "proj_a" },
    });
    expect(publishedCampaign.where).toEqual({ AND: [{ projectId: "proj_a" }, { status: "published" }] });
    const publicGifts = applyScope({ type: "public-campaign" }, "LabContribution", "findMany", {
      where: { userId: "user_giver", campaignId: "camp_a" },
    });
    expect(publicGifts.select).toEqual({ campaignId: true, packageId: true, amountCents: true, status: true });
    expect(publicGifts.select).not.toHaveProperty("userId");
    expect(publicGifts.where).toEqual({
      AND: [{ campaignId: "camp_a" }, { status: "paid", campaign: { status: "published" } }],
    });
    expect(() => applyScope({ type: "public-listed" }, "LabProject", "findMany", {})).toThrow(TenantScopeError);
    expect(() => applyScope({ type: "public-listed" }, "StaffDecision", "findMany", {})).toThrow(TenantScopeError);
  });

  it("limits the public platform read to name, slug, and description", () => {
    const scoped = applyScope({ type: "public-platform" }, "Tenant", "findFirst", {});
    expect(scoped.select).toEqual({ name: true, slug: true, description: true });
    expect(scoped.select).not.toHaveProperty("memberships");
    expect(() => applyScope({ type: "public-platform" }, "Membership", "findMany", {})).toThrow(TenantScopeError);
  });

  it("refuses to use a slug lookup for notes", () => {
    expect(() => applyScope({ type: "slug", slug: "acme" }, "Note", "findMany", {})).toThrow(
      TenantScopeError,
    );
  });

  it("limits API key lookup to the presented hash", () => {
    const hash = "a".repeat(64);
    const scoped = applyScope({ type: "api-key", hash }, "ApiKey", "findFirst", {});
    expect(scoped.where).toEqual({ AND: [{}, { hash, revokedAt: null }] });
  });

  it("requires provisioned ids to match the scope", () => {
    expect(() =>
      applyScope({ type: "provision", tenantId: "tenant_acme" }, "Tenant", "create", {
        data: { id: "tenant_other" },
      }),
    ).toThrow(TenantScopeError);
  });

  it("limits a user to their own profile and blocks proposal decisions", () => {
    const user = { type: "user", userId: "user_1234" } as const;
    expect(applyScope(user, "UserProfile", "findFirst", {}).where).toEqual({
      AND: [{}, { userId: "user_1234" }],
    });
    expect(() =>
      applyScope(user, "VolunteerProposal", "updateMany", {
        data: { status: "accepted" },
      }),
    ).toThrow(TenantScopeError);
  });

  it("lists only published projects and reads one unlisted project by token", () => {
    expect(applyScope({ type: "public-listed" }, "Project", "findMany", {}).where).toEqual({
      AND: [{}, { status: "published", visibility: "listed" }],
    });
    const token = "a".repeat(24);
    expect(applyScope({ type: "public-token", token }, "Project", "findFirst", {}).where).toEqual({
      AND: [{}, { publicToken: token, status: "published", visibility: "unlisted" }],
    });
    expect(() => applyScope({ type: "public-listed" }, "VolunteerProposal", "findMany", {})).toThrow(
      TenantScopeError,
    );
  });
});
