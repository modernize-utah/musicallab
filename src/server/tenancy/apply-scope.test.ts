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
