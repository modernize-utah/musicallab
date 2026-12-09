import type { Actor } from "@/server/auth/actor";
import { createPlatformService, type PlatformMembership, type PlatformRepository } from "@/server/platform/platform-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError } from "@/server/tenancy/errors";

function repository() {
  const memberships: PlatformMembership[] = [];
  const active = new Map<string, string | null>();
  const kinds = new Map<string, "platform" | "producer">([[PLATFORM_TENANT_ID, "platform"], ["tenant_school", "producer"]]);
  const membershipReads: string[] = [];
  const repo: PlatformRepository = {
    async findMembership(tenantId, userId) {
      membershipReads.push(tenantId);
      return memberships.find((row) => row.tenantId === tenantId && row.userId === userId) ?? null;
    },
    async createMembership(input) {
      memberships.push(input);
    },
    async setRole(tenantId, userId, role) {
      const row = memberships.find((item) => item.tenantId === tenantId && item.userId === userId);
      if (row) {
        row.role = role;
      }
    },
    async activeTenant(userId) {
      return active.get(userId) ?? null;
    },
    async setActiveTenant(userId, tenantId) {
      active.set(userId, tenantId);
    },
    async tenantKind(tenantId) {
      return kinds.get(tenantId) ?? null;
    },
  };
  return { repo, memberships, active, membershipReads };
}

const member: Actor = { tenantId: null, userId: "user_member", email: "member@example.com", method: "session" };
const staff: Actor = { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", email: "staff@example.com", method: "session" };

describe("platform service", () => {
  it("creates one platform membership and does not remove staff", async () => {
    const { repo, memberships, active } = repository();
    const service = createPlatformService(repo);
    await expect(service.ensureMember(member)).resolves.toEqual({ role: "member" });
    await expect(service.ensureMember(member)).resolves.toEqual({ role: "member" });
    expect(memberships).toEqual([{ tenantId: PLATFORM_TENANT_ID, userId: "user_member", role: "member" }]);
    expect(active.get("user_member")).toBe(PLATFORM_TENANT_ID);

    memberships[0]!.role = "staff";
    active.set("user_member", "tenant_school");
    await expect(service.ensureMember(member)).resolves.toEqual({ role: "staff" });
    expect(memberships).toHaveLength(1);
    expect(memberships[0]?.role).toBe("staff");
    expect(active.get("user_member")).toBe("tenant_school");
  });

  it("does not replace an active producer tenant", async () => {
    const { repo, active } = repository();
    active.set("user_member", "tenant_school");
    const service = createPlatformService(repo);
    await service.ensureMember(member);
    expect(active.get("user_member")).toBe("tenant_school");
  });

  it("refuses to grant staff to an actor who is not platform staff", async () => {
    const { repo } = repository();
    const service = createPlatformService(repo);
    await service.ensureMember(member);
    await expect(service.grantStaff(member, "user_other")).rejects.toThrow(TenantScopeError);
    await expect(service.requireStaff(member)).rejects.toThrow(TenantScopeError);
  });

  it("lets platform staff and a platform API key grant staff", async () => {
    const { repo, memberships } = repository();
    memberships.push({ tenantId: PLATFORM_TENANT_ID, userId: "user_staff", role: "staff" });
    const service = createPlatformService(repo);
    await expect(service.grantStaff(staff, "user_member")).resolves.toEqual({ userId: "user_member" });
    expect(memberships.find((row) => row.userId === "user_member")?.role).toBe("staff");

    const key: Actor = { tenantId: PLATFORM_TENANT_ID, userId: null, email: null, method: "api-key" };
    await expect(service.grantStaff(key, "user_next")).resolves.toEqual({ userId: "user_next" });
  });

  it("does not read platform memberships for a producer credential", async () => {
    const { repo, memberships, membershipReads } = repository();
    memberships.push({ tenantId: PLATFORM_TENANT_ID, userId: "user_member", role: "staff" });
    const service = createPlatformService(repo);
    const producer: Actor = { tenantId: "tenant_school", userId: null, email: null, method: "api-key" };
    await expect(service.me(producer)).resolves.toEqual({ role: null, tenantKind: "producer" });
    expect(membershipReads).not.toContain(PLATFORM_TENANT_ID);
  });
});
