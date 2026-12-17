import type { Actor } from "@/server/auth/actor";
import { createCommunityService, type CommunityRepository } from "@/server/communities/community-service";
import { ValidationError } from "@/server/tenancy/errors";

const outsider: Actor = { tenantId: null, userId: "user_other", email: "other@example.com", method: "session" };

function repository(): CommunityRepository {
  const communities = [
    { id: "tenant_acme", slug: "acme", name: "Acme", description: "", roles: ["owner"], userId: "user_owner" },
    { id: "tenant_musical_lab", slug: "musical-lab", name: "Musical Lab", description: "", roles: ["member"], userId: "user_owner" },
  ];
  let active: string | null = "tenant_musical_lab";
  return {
    async insertCommunity(input) {
      communities.push({ ...input, roles: ["owner"], userId: input.ownerId });
    },
    async listForUser(userId) {
      return communities
        .filter((community) => community.userId === userId)
        .map((community) => ({
          id: community.id,
          slug: community.slug,
          name: community.name,
          description: community.description,
          roles: community.roles,
        }));
    },
    async setActiveTenant(_userId, tenantId) {
      active = tenantId;
    },
    async createOrganization(input) {
      return input;
    },
    async listOrganizations() {
      return [];
    },
    async listRoles(tenantId) {
      return tenantId === "tenant_acme" ? [{ userId: "user_owner", role: "owner", organizationId: null }] : [];
    },
    async assignRole(input) {
      if (input.tenantId !== "tenant_acme") {
        throw new Error("leak");
      }
    },
    active: () => active,
  } as CommunityRepository & { active: () => string | null };
}

describe("community service", () => {
  it("refuses to switch into a community the user has not joined", async () => {
    const service = createCommunityService(repository());
    await expect(service.switchTo(outsider, "tenant_acme")).rejects.toThrow(ValidationError);
  });

  it("switches the active tenant between the platform and a producer", async () => {
    const repo = repository() as CommunityRepository & { active: () => string | null };
    const owner: Actor = { tenantId: "tenant_musical_lab", userId: "user_owner", email: "owner@example.com", method: "session" };
    const service = createCommunityService(repo);
    await service.switchTo(owner, "tenant_acme");
    expect(repo.active()).toBe("tenant_acme");
    await service.switchTo(owner, "tenant_musical_lab");
    expect(repo.active()).toBe("tenant_musical_lab");
  });
});
