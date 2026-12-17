import { createTestApi } from "@/test/api";
import type { Actor } from "@/server/auth/actor";
import { createScheduleService, type ScheduleEvent, type ScheduleRepository } from "@/server/productions/schedule-service";

function api() {
  const events: Array<ScheduleEvent & { tenantId: string }> = [];
  const tokens = new Map<string, { tenantId: string; licenseId: string }>();
  const repository: ScheduleRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_a", status: "accepted" } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : userId === "user_cast" ? "member" : null),
    assignments: async () => [{ userId: "user_cast", position: "cast" }],
    events: async (tenantId, licenseId) => events.filter((event) => event.tenantId === tenantId && event.licenseId === licenseId),
    sceneLicense: async () => "lic_a",
    songLicense: async () => null,
    insertEvent: async (tenantId, event) => {
      events.push({ ...event, tenantId });
    },
    updateEvent: async () => true,
    deleteEvent: async () => true,
    saveToken: async (tenantId, licenseId, tokenHash) => {
      tokens.set(tokenHash, { tenantId, licenseId });
    },
    findToken: async (tokenHash) => tokens.get(tokenHash) ?? null,
  };
  const actors = new Map<string, Actor>([
    ["wak_admin", { tenantId: "tenant_a", userId: "user_admin", email: null, method: "api-key" }],
    ["wak_cast", { tenantId: "tenant_a", userId: "user_cast", email: null, method: "api-key" }],
  ]);
  const app = createTestApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    ratings: { summary: async () => { throw new Error("unused"); } } as never,
    schedule: createScheduleService(repository, { createId: () => "event_1" }),
  });
  return app;
}

describe("schedule api", () => {
  it("lets a cast member list events, refuses their create, rejects an unknown kind, and hides a bad feed token", async () => {
    const app = api();
    const created = await app.request("/api/v1/productions/lic_a/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_admin" },
      body: JSON.stringify({ kind: "rehearsal", title: "Harbor rehearsal", startsAt: "2026-05-02T17:00:00Z", endsAt: "2026-05-02T19:00:00Z" }),
    });
    expect(created.status).toBe(201);
    const listed = await app.request("/api/v1/productions/lic_a/events", { headers: { "x-api-key": "wak_cast" } });
    expect(listed.status).toBe(200);
    const refused = await app.request("/api/v1/productions/lic_a/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_cast" },
      body: JSON.stringify({ kind: "rehearsal", title: "Extra", startsAt: "2026-05-03T17:00:00Z", endsAt: "2026-05-03T19:00:00Z" }),
    });
    expect(refused.status).toBe(403);
    const gala = await app.request("/api/v1/productions/lic_a/events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_admin" },
      body: JSON.stringify({ kind: "gala", title: "Gala", startsAt: "2026-05-04T17:00:00Z", endsAt: "2026-05-04T19:00:00Z" }),
    });
    expect(gala.status).toBe(400);
    const missing = await app.request("/api/v1/calendars/not-a-token");
    expect(missing.status).toBe(404);
  });
});
