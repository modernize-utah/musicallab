import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createAnnouncementService, type AnnouncementRepository, type NoticeRow } from "@/server/productions/announcement-service";

function api() {
  const notices: NoticeRow[] = [];
  const repository: AnnouncementRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_a", status: "accepted", state: null } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : "member"),
    assignments: async () => [
      { userId: "user_youth", position: "cast" },
      { userId: "user_cast", position: "cast" },
    ],
    placements: async () => [],
    sceneCharacters: async () => [],
    songCharacters: async () => [],
    relationships: async () => [{ kind: "guardian", fromUserId: "user_parent", toUserId: "user_youth" }],
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    profile: async (userId) => ({
      email: `${userId}@example.com`,
      phone: "",
      emailOptIn: false,
      smsOptIn: false,
      birthDate: userId === "user_youth" ? "2012-01-01" : "1990-01-01",
    }),
    insertAnnouncement: async () => undefined,
    insertNotice: async (_tenantId, notice) => {
      notices.push(notice);
    },
    noticesForUser: async () => [],
    markRead: async () => false,
    saveReminder: async () => undefined,
    reminderPrefs: async () => [],
    eventsInWindow: async () => [],
    reminderSent: async () => false,
    markReminder: async () => undefined,
  };
  const actors = new Map<string, Actor>([
    ["wak_admin", { tenantId: "tenant_a", userId: "user_admin", email: null, method: "api-key" }],
    ["wak_cast", { tenantId: "tenant_a", userId: "user_cast", email: null, method: "api-key" }],
  ]);
  const app = createApi({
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
    people: { list: async () => null } as never,
    auditions: { publish: async () => null } as never,
    schedule: { list: async () => null } as never,
    announcements: createAnnouncementService(repository, { now: () => new Date("2026-12-09T12:00:00Z"), createId: () => "notice_1" }),
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
  });
  return { app, notices };
}

describe("announcement api", () => {
  it("resolves a guardian, skips email for someone opted out, and refuses a cast member", async () => {
    const { app, notices } = api();
    const sent = await app.request("/api/v1/productions/lic_a/announcements", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_admin" },
      body: JSON.stringify({ body: "Call time", audience: { relationship: { kind: "guardians_of", userId: "user_youth" } } }),
    });
    expect(sent.status).toBe(201);
    expect(notices.map((notice) => notice.userId)).toEqual(["user_parent", "user_parent", "user_parent"]);
    expect(notices.find((notice) => notice.channel === "app")?.status).toBe("sent");
    expect(notices.find((notice) => notice.channel === "email")?.status).toBe("skipped");
    const refused = await app.request("/api/v1/productions/lic_a/announcements", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_cast" },
      body: JSON.stringify({ body: "Nope", audience: { positions: ["cast"] } }),
    });
    expect(refused.status).toBe(403);
  });
});
