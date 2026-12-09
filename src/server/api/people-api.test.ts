import { createApi } from "@/server/api/create-api";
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
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_a", status: "accepted", state: null } : null),
    role: async (tenantId, userId) => (tenantId === "tenant_a" && userId === "user_admin" ? "owner" : tenantId === "tenant_b" && userId === "user_b" ? "owner" : null),
    ensureMember: async () => undefined,
    assignments: async () => assignments.map((position) => ({ userId: "user_youth", position })),
    insertAssignment: async (_tenantId, _licenseId, _userId, position) => {
      assignments.push(position);
    },
    relationships: async () => links as never,
    invites: async () => [],
    insertRelationship: async (_tenantId, link) => {
      links.push(link);
    },
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    birthDate: async (userId) => births.get(userId) ?? null,
    savePerformer: async () => undefined,
    insertMedia: async () => undefined,
    insertInvite: async () => "invite_1",
    findInvite: async () => null,
    markAccepted: async () => undefined,
  };
  const actors = new Map<string, Actor>([
    ["wak_admin", { tenantId: "tenant_a", userId: "user_admin", email: "admin@example.com", method: "api-key" }],
    ["wak_b", { tenantId: "tenant_b", userId: "user_b", email: "b@example.com", method: "api-key" }],
  ]);
  return createApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    notes: { list: async () => [] } as never,
    projects: { list: async () => [] } as never,
    casting: { listNeeds: async () => [] } as never,
    platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as never,
    pitches: { listPublished: async () => [] } as never,
    ratings: { summary: async () => { throw new Error("unused"); } } as never,
    decisions: { listQueue: async () => [] } as never,
    labProjects: { list: async () => [] } as never,
    credits: { list: async () => [] } as never,
    company: { listCharacters: async () => [] } as never,
    script: { tree: async () => null } as never,
    songs: { list: async () => null } as never,
    labNotes: { listNotes: async () => null } as never,
    labAssets: { listAssets: async () => null } as never,
    versions: { listVersions: async () => null } as never,
    plans: { getPlan: async () => null } as never,
    campaigns: { getCampaign: async () => null } as never,
    demos: { status: async () => null } as never,
    vetting: { status: async () => null } as never,
    betas: { status: async () => null } as never,
    catalogs: { listCatalog: async () => [] } as never,
    licenses: { accept: async () => null } as never,
    deliveries: { readScene: async () => null } as never,
    people: createPeopleService(repository, async () => false, { now: () => new Date("2026-12-09T12:00:00Z"), mailConfigured: () => false }),
    auditions: { publish: async () => null } as never,
    schedule: { list: async () => null } as never,
    announcements: { send: async () => null } as never,
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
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
