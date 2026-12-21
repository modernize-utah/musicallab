import { createTestApi } from "@/test/api";
import type { Actor } from "@/server/auth/actor";
import { createPeopleService, type PeopleRepository } from "@/server/productions/people-service";

function api() {
  const assignments: string[] = [];
  const links: Array<{ kind: string; fromUserId: string; toUserId: string }> = [];
  const births = new Map<string, string | null>([
    ["user_youth", "2010-06-01"],
    ["user_admin", "1990-01-01"],
  ]);
  const repository: PeopleRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_a", status: "accepted", state: null, title: "Harbor" } : null),
    role: async (tenantId, userId) => (tenantId === "tenant_a" && userId === "user_admin" ? "owner" : tenantId === "tenant_b" && userId === "user_b" ? "owner" : null),
    ensureMember: async () => undefined,
    assignments: async () => assignments.map((position) => ({ userId: "user_youth", position })),
    insertAssignment: async (_tenantId, _licenseId, _userId, position) => {
      assignments.push(position);
    },
    relationships: async () => links as never,
    invites: async () => [],
    members: async () => [],
    people: async (userIds) => userIds.map((userId) => ({ userId, name: "", email: "" })),
    userByEmail: async (email) => ({ userId: email.split("@")[0] ?? email, name: "", email }),
    insertRelationship: async (_tenantId, link) => {
      links.push(link);
    },
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    birthDate: async (userId) => births.get(userId) ?? null,
    savePerformer: async () => undefined,
    readPerformer: async () => ({ vocalRange: "", training: "", interests: "" }),
    listMedia: async () => [],
    insertMedia: async () => undefined,
    insertInvite: async () => "invite_1",
    findInvite: async () => null,
    markAccepted: async () => undefined,
  };
  const actors = new Map<string, Actor>([
    ["wak_admin", { tenantId: "tenant_a", userId: "user_admin", email: "admin@example.com", method: "api-key" }],
    ["wak_b", { tenantId: "tenant_b", userId: "user_b", email: "b@example.com", method: "api-key" }],
  ]);
  return createTestApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    ratings: { summary: async () => { throw new Error("unused"); } } as never,
    people: createPeopleService(repository, async () => false, { now: () => new Date("2026-12-09T12:00:00Z"), mailConfigured: () => false }),
  });
}

describe("people api", () => {
  it("refuses a 16-year-old cast until a guardian is linked, and hides the company from another producer", async () => {
    const app = api();
    const blocked = await app.request("/api/v1/productions/lic_a/assignments", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_admin" },
      body: JSON.stringify({ userId: "user_youth", position: "cast" }),
    });
    expect(blocked.status).toBe(400);
    const linked = await app.request("/api/v1/productions/lic_a/relationships", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_admin" },
      body: JSON.stringify({ kind: "guardian", fromUserId: "user_admin", toUserId: "user_youth" }),
    });
    expect(linked.status).toBe(201);
    const cast = await app.request("/api/v1/productions/lic_a/assignments", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_admin" },
      body: JSON.stringify({ userId: "user_youth", position: "cast" }),
    });
    expect(cast.status).toBe(201);
    const outsider = await app.request("/api/v1/productions/lic_a/people", { headers: { "x-api-key": "wak_b" } });
    expect(outsider.status).toBe(404);
  });
});
