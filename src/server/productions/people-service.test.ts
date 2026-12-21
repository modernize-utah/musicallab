import { createPeopleService, profileMediaPrefix, type PeopleRepository } from "@/server/productions/people-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import type { Actor } from "@/server/auth/actor";

const admin: Actor = { userId: "user_admin", tenantId: "tenant_school_a", email: "user_admin@example.com", method: "session" };
const outsider: Actor = { userId: "user_other", tenantId: "tenant_school_b", email: "user_other@example.com", method: "session" };
const crew: Actor = { userId: "user_crew", tenantId: null, email: "user_crew@example.com", method: "session" };

function memory() {
  const assignments: Array<{ tenantId: string; userId: string; position: string }> = [];
  const links: Array<{ tenantId: string; kind: "parent" | "guardian" | "sibling"; fromUserId: string; toUserId: string }> = [];
  const births = new Map<string, string | null>([
    ["user_youth", "2012-01-01"],
    ["user_admin", "1990-01-01"],
  ]);
  const roles = new Map<string, string>([["user_admin", "owner"]]);
  let stored: { tokenHash: string; email: string; positions: string[]; tenantId: string; licenseId: string; acceptedAt: string | null } | null = null;
  const repository: PeopleRepository = {
    license: async (licenseId) => (licenseId === "license_a" ? { producerTenantId: "tenant_school_a", status: "accepted", state: "UT", title: "Harbor" } : null),
    role: async (_tenantId, userId) => roles.get(userId) ?? null,
    ensureMember: async (_tenantId, userId) => {
      roles.set(userId, roles.get(userId) ?? "member");
    },
    assignments: async (tenantId) => assignments.filter((row) => row.tenantId === tenantId).map(({ userId, position }) => ({ userId, position })),
    insertAssignment: async (tenantId, _licenseId, userId, position) => {
      assignments.push({ tenantId, userId, position });
    },
    relationships: async (tenantId) => links.filter((row) => row.tenantId === tenantId),
    invites: async () => [],
    members: async () => [],
    people: async (userIds) => userIds.map((userId) => ({ userId, name: "", email: "" })),
    userByEmail: async (email) => ({ userId: email.split("@")[0] ?? email, name: "", email }),
    insertRelationship: async (tenantId, link) => {
      links.push({ tenantId, ...link });
    },
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    birthDate: async (userId) => (births.has(userId) ? births.get(userId) ?? null : null),
    savePerformer: async () => undefined,
    readPerformer: async () => ({ vocalRange: "", training: "", interests: "" }),
    listMedia: async () => [],
    insertMedia: async () => undefined,
    insertInvite: async (_tenantId, invite) => {
      stored = { ...invite, tenantId: "tenant_school_a", acceptedAt: null, expiresAt: invite.expiresAt.toISOString() } as never;
      return "invite_1";
    },
    findInvite: async (tokenHash) =>
      stored && stored.tokenHash === tokenHash
        ? { id: "invite_1", tenantId: stored.tenantId, licenseId: stored.licenseId, email: stored.email, positions: stored.positions, expiresAt: new Date(Date.now() + 86400000).toISOString(), acceptedAt: stored.acceptedAt }
        : null,
    markAccepted: async () => {
      if (stored) stored.acceptedAt = new Date().toISOString();
    },
  };
  return { repository, assignments, links, births, roles };
}

describe("production people", () => {
  it("refuses a cast without a birth date or a guardian and writes nothing", async () => {
    const db = memory();
    const service = createPeopleService(db.repository, async () => false, { now: () => new Date("2026-12-09T12:00:00Z"), mailConfigured: () => false });
    await expect(service.assign(admin, "license_a", { userId: "user_unknown", position: "cast" })).rejects.toThrow(ValidationError);
    await expect(service.assign(admin, "license_a", { userId: "user_youth", position: "cast" })).rejects.toThrow(
      "A guardian is required before this person can join the cast",
    );
    await service.link(admin, "license_a", { kind: "sibling", fromUserId: "user_admin", toUserId: "user_youth" });
    await expect(service.assign(admin, "license_a", { userId: "user_youth", position: "cast" })).rejects.toThrow(ValidationError);
    expect(db.assignments).toHaveLength(0);
    await service.link(admin, "license_a", { kind: "guardian", fromUserId: "user_admin", toUserId: "user_youth" });
    await expect(service.assign(admin, "license_a", { userId: "user_youth", position: "cast" })).resolves.toEqual({
      userId: "user_youth",
      position: "cast",
    });
  });

  it("hides another company's people and rejects media for a different user", async () => {
    const db = memory();
    const service = createPeopleService(db.repository, async () => false, { mailConfigured: () => false });
    await service.assign(admin, "license_a", { userId: "user_admin", position: "crew" });
    await expect(service.list(outsider, "license_a")).resolves.toBeNull();
    await expect(service.addMedia(admin, { kind: "image", url: "", pathname: profileMediaPrefix("user_other") + "photo.png", contentType: "image/png" })).rejects.toThrow(
      "Profile media must stay with its owner",
    );
  });

  it("invites a crew member by a hashed token and accepts into the company", async () => {
    const db = memory();
    const service = createPeopleService(db.repository, async () => false, { now: () => new Date("2026-12-09T12:00:00Z"), mailConfigured: () => false });
    const invite = await service.invite(admin, "license_a", { email: "user_crew@example.com", positions: ["crew"] });
    expect(invite?.acceptPath).toMatch(/^\/app\/productions\/invites\/[a-f0-9]+$/);
    expect(JSON.stringify(invite)).not.toContain("tokenHash");
    const token = invite?.acceptPath?.split("/").pop() ?? "";
    await service.accept(crew, token);
    expect(db.assignments).toEqual([{ tenantId: "tenant_school_a", userId: "user_crew", position: "crew" }]);
    expect(db.roles.get("user_crew")).toBe("member");
  });

  it("blocks a member who is not a company admin", async () => {
    const db = memory();
    db.roles.set("user_member", "member");
    const service = createPeopleService(db.repository, async () => false);
    const member: Actor = { userId: "user_member", tenantId: "tenant_school_a", email: null, method: "session" };
    await expect(service.invite(member, "license_a", { email: "a@example.com", positions: ["crew"] })).rejects.toBeInstanceOf(TenantScopeError);
  });
});
