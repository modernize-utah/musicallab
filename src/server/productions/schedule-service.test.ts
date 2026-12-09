import { createHash } from "node:crypto";
import { ValidationError } from "@/server/tenancy/errors";
import { createScheduleService, type ScheduleEvent, type ScheduleRepository } from "@/server/productions/schedule-service";

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function fixture() {
  const events: Array<ScheduleEvent & { tenantId: string }> = [];
  const tokens = new Map<string, { tenantId: string; licenseId: string }>();
  const repository: ScheduleRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_school_a", status: "accepted" } : id === "lic_b" ? { producerTenantId: "tenant_school_b", status: "accepted" } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : userId === "user_cast" ? "member" : null),
    assignments: async () => [{ userId: "user_cast", position: "cast" }],
    events: async (tenantId, licenseId) => events.filter((event) => event.tenantId === tenantId && event.licenseId === licenseId),
    sceneLicense: async (_tenantId, sceneId) => (sceneId === "scene_a" ? "lic_a" : sceneId === "scene_b" ? "lic_b" : null),
    songLicense: async () => null,
    insertEvent: async (tenantId, event) => {
      events.push({ ...event, tenantId });
    },
    updateEvent: async () => true,
    deleteEvent: async () => true,
    saveToken: async (tenantId, licenseId, tokenHash) => {
      for (const [key, value] of tokens) {
        if (value.licenseId === licenseId) tokens.delete(key);
      }
      tokens.set(tokenHash, { tenantId, licenseId });
    },
    findToken: async (tokenHash) => tokens.get(tokenHash) ?? null,
  };
  let n = 0;
  const service = createScheduleService(repository, { createId: (prefix) => `${prefix}_${++n}` });
  return { service, events, tokens };
}

const admin = { tenantId: "tenant_school_a", userId: "user_admin", email: null, method: "session" as const };
const cast = { tenantId: "tenant_school_a", userId: "user_cast", email: null, method: "session" as const };
const other = { tenantId: "tenant_school_b", userId: "user_admin", email: null, method: "session" as const };

describe("schedule service", () => {
  it("refuses an end before the start and a scene from another license", async () => {
    const { service } = fixture();
    await expect(
      service.create(admin, "lic_a", { kind: "rehearsal", title: "Read", startsAt: "2026-05-02T18:00:00Z", endsAt: "2026-05-02T17:00:00Z" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      service.create(admin, "lic_a", { kind: "rehearsal", title: "Read", startsAt: "2026-05-02T17:00:00Z", endsAt: "2026-05-02T18:00:00Z", sceneId: "scene_b" }),
    ).rejects.toThrow("That scene is not in this production");
  });

  it("rotates the feed so the previous token is missing and the body stays on one production", async () => {
    const { service } = fixture();
    await service.create(admin, "lic_a", { kind: "rehearsal", title: "Harbor rehearsal", startsAt: "2026-05-02T17:00:00Z", endsAt: "2026-05-02T19:00:00Z", location: "Dock" });
    await service.create(other, "lic_b", { kind: "opening", title: "Other opening", startsAt: "2026-06-01T19:00:00Z", endsAt: "2026-06-01T21:00:00Z" });
    const first = await service.rotateFeed(admin, "lic_a");
    const second = await service.rotateFeed(admin, "lic_a");
    expect(await service.feed(first?.token ?? "")).toBeNull();
    const body = await service.feed(second?.token ?? "");
    expect(body).toContain("Harbor rehearsal");
    expect(body).not.toContain("Other opening");
    const isolated = await service.list(other, "lic_a");
    expect(isolated).toBeNull();
  });

  it("lets a cast member read and refuses their edit", async () => {
    const { service } = fixture();
    await service.create(admin, "lic_a", { kind: "opening", title: "Opening night", startsAt: "2026-06-01T19:00:00Z", endsAt: "2026-06-01T21:00:00Z" });
    const board = await service.list(cast, "lic_a");
    expect(board?.events).toHaveLength(1);
    await expect(
      service.create(cast, "lic_a", { kind: "rehearsal", title: "Extra", startsAt: "2026-05-02T17:00:00Z", endsAt: "2026-05-02T18:00:00Z" }),
    ).rejects.toThrow("Only production staff can edit the calendar");
    expect(hash("unused")).toHaveLength(64);
  });
});
