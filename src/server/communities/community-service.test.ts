import { createHash } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import { createCommunityService, type CommunityRepository, type MailMessage } from "@/server/communities/community-service";
import { ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { tenantId: "tenant_acme", userId: "user_owner", email: "owner@example.com", method: "session" };
const outsider: Actor = { tenantId: null, userId: "user_other", email: "other@example.com", method: "session" };

function repository(): CommunityRepository & { invites: Array<{ tokenHash: string; email: string }> } {
  const communities = [
    { id: "tenant_acme", slug: "acme", name: "Acme", description: "", roles: ["owner"], userId: "user_owner" },
  ];
  const invites: Array<{ id: string; tenantId: string; email: string; role: string; tokenHash: string; expiresAt: string; acceptedAt: string | null }> = [];
  return {
    invites,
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
    async setActiveTenant() {},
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
    async createInvite(input) {
      invites.push({ ...input, acceptedAt: null });
    },
    async findInvite(tokenHash) {
      return invites.find((invite) => invite.tokenHash === tokenHash) ?? null;
    },
    async acceptInvite(input) {
      communities.push({
        id: input.tenantId,
        slug: "acme",
        name: "Acme",
        description: "",
        roles: [input.role],
        userId: input.userId,
      });
    },
  };
}

describe("community service", () => {
  it("refuses to switch into a community the user has not joined", async () => {
    const service = createCommunityService(repository(), { send: async () => {} });
    await expect(service.switchTo(outsider, "tenant_acme")).rejects.toThrow(ValidationError);
  });

  it("sends an invite only from a community manager and accepts the matching email", async () => {
    const repo = repository();
    const sent: MailMessage[] = [];
    const service = createCommunityService(repo, { send: async (message) => void sent.push(message) });
    const member: Actor = { ...outsider, tenantId: "tenant_acme" };
    await expect(service.invite(member, { email: "new@example.com", role: "member" })).rejects.toThrow(
      ValidationError,
    );
    await service.invite(owner, { email: "new@example.com", role: "member" });
    const token = sent[0]?.text.split("/app/invites/")[1] ?? "";
    expect(createHash("sha256").update(token).digest("hex")).toBe(repo.invites[0]?.tokenHash);
    await expect(
      service.acceptInvite(
        { ...outsider, email: "someoneelse@example.com" },
        token,
      ),
    ).rejects.toThrow(ValidationError);
    await expect(service.acceptInvite({ ...outsider, email: "new@example.com" }, token)).resolves.toEqual({
      tenantId: "tenant_acme",
    });
  });
});
