import { createAnnouncementService, resolveAudienceFrom, type AnnouncementRepository, type NoticeRow } from "@/server/productions/announcement-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";

const tables = {
  assignments: [
    { userId: "user_crew", position: "crew" },
    { userId: "user_cast", position: "cast" },
    { userId: "user_youth", position: "cast" },
    { userId: "user_minor", position: "cast" },
  ],
  placements: [
    { userId: "user_cast", castId: "cast_1", characterId: "char_marina" },
    { userId: "user_youth", castId: "cast_1", characterId: "char_theo" },
  ],
  sceneCharacters: [{ sceneId: "scene_open", characterId: "char_marina" }],
  songCharacters: [],
  relationships: [
    { kind: "guardian" as const, fromUserId: "user_parent", toUserId: "user_youth" },
    { kind: "sibling" as const, fromUserId: "user_youth", toUserId: "user_sib" },
  ],
};

describe("announcement audience", () => {
  it("combines position and scene and returns guardians without siblings", () => {
    expect(resolveAudienceFrom({ positions: ["cast"], sceneId: "scene_open" }, tables)).toEqual(["user_cast"]);
    expect(resolveAudienceFrom({ relationship: { kind: "guardians_of", userId: "user_youth" } }, tables)).toEqual(["user_parent"]);
    expect(resolveAudienceFrom({ relationship: { kind: "siblings_of", userId: "user_youth" } }, tables)).toEqual(["user_sib"]);
  });
});

function fixture() {
  const notices: Array<NoticeRow & { tenantId: string }> = [];
  const reminders = new Set<string>();
  const repository: AnnouncementRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_school_a", status: "accepted", state: null } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : "member"),
    assignments: async (tenantId) => (tenantId === "tenant_school_a" ? tables.assignments : []),
    placements: async (tenantId) => (tenantId === "tenant_school_a" ? tables.placements : []),
    sceneCharacters: async () => tables.sceneCharacters,
    songCharacters: async () => [],
    relationships: async () => tables.relationships,
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    profile: async (userId) => ({
      email: `${userId}@example.com`,
      phone: "",
      emailOptIn: userId === "user_cast",
      smsOptIn: false,
      app: false,
      birthDate: userId === "user_youth" || userId === "user_minor" ? "2012-01-01" : "1990-01-01",
    }),
    insertAnnouncement: async () => undefined,
    insertNotice: async (tenantId, notice) => {
      notices.push({ ...notice, tenantId });
    },
    noticesForUser: async (tenantId, userId) => notices.filter((notice) => notice.tenantId === tenantId && notice.userId === userId),
    tenantIds: async () => ["tenant_school_a"],
    markRead: async () => true,
    saveReminder: async () => undefined,
    reminderPrefs: async () => [{ tenantId: "tenant_school_a", licenseId: "lic_a", userId: "user_cast", remindMinutes: 60 }],
    eventsInWindow: async () => [{ id: "event_1", title: "Harbor rehearsal", startsAt: "2026-05-02T18:00:00.000Z" }],
    reminderSent: async (_tenantId, eventId, userId) => reminders.has(`${eventId}:${userId}`),
    markReminder: async (_tenantId, eventId, userId) => {
      reminders.add(`${eventId}:${userId}`);
    },
  };
  const service = createAnnouncementService(repository, { now: () => new Date("2026-12-09T12:00:00Z"), createId: (() => { let n = 0; return (prefix: string) => `${prefix}_${++n}`; })() });
  return { service, notices };
}

const admin = { tenantId: "tenant_school_a", userId: "user_admin", email: null, method: "session" as const };
const cast = { tenantId: "tenant_school_a", userId: "user_cast", email: null, method: "session" as const };

describe("announcement service", () => {
  it("skips a minor without a guardian, ignores a false app switch, and writes a skipped email with a sent app notice", async () => {
    const { service, notices } = fixture();
    const sent = await service.send(admin, "lic_a", { body: "Call time is six", audience: { positions: ["cast", "crew"] } });
    expect(sent?.skipped).toContain("user_minor");
    const castNotices = notices.filter((notice) => notice.userId === "user_cast");
    expect(castNotices.find((notice) => notice.channel === "app")?.status).toBe("sent");
    expect(castNotices.find((notice) => notice.channel === "email")?.status).toBe("sent");
    const crewNotices = notices.filter((notice) => notice.userId === "user_crew");
    expect(crewNotices.find((notice) => notice.channel === "app")?.status).toBe("sent");
    expect(crewNotices.find((notice) => notice.channel === "email")?.status).toBe("skipped");
    expect(notices.find((notice) => notice.userId === "user_minor" && notice.channel === "app")).toBeUndefined();
  });

  it("refuses a cast member and isolates another producer", async () => {
    const { service } = fixture();
    await expect(service.send(cast, "lic_a", { body: "Hello", audience: { positions: ["crew"] } })).rejects.toThrow("Only production staff can send an announcement");
    expect(await service.send({ ...admin, tenantId: "tenant_school_b" }, "lic_a", { body: "Hello", audience: { positions: ["crew"] } })).toBeNull();
  });

  it("sends a reminder once for the same event", async () => {
    const { service, notices } = fixture();
    const actor = { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", email: null, method: "api-key" as const };
    expect((await service.runReminders(actor)).created).toBe(1);
    expect((await service.runReminders(actor)).created).toBe(0);
    expect(notices.filter((notice) => notice.body.startsWith("Reminder:")).length).toBe(1);
  });
});
