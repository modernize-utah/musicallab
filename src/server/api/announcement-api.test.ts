import { createTestApi } from "@/test/api";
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
    tenantIds: async () => ["tenant_a"],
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
  const app = createTestApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    ratings: { summary: async () => { throw new Error("unused"); } } as never,
    announcements: createAnnouncementService(repository, { now: () => new Date("2026-12-09T12:00:00Z"), createId: () => "notice_1" }),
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
