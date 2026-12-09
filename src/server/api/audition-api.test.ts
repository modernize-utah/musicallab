import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createAuditionService, type ApplicationRecord, type AuditionRecord, type AuditionRepository, type NoteRecord, type PlacementRecord } from "@/server/productions/audition-service";

function api() {
  const applications: ApplicationRecord[] = [];
  const notes: NoteRecord[] = [];
  const placements: PlacementRecord[] = [];
  const audition: AuditionRecord = {
    id: "audition_1",
    licenseId: "lic_a",
    title: "Spring",
    opensAt: "2026-12-01T00:00:00.000Z",
    closesAt: "2026-12-20T00:00:00.000Z",
    videoAllowed: false,
    questions: [{ id: "question_1", prompt: "Why this show?", required: true, position: 0 }],
  };
  const repository: AuditionRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_a", status: "accepted", state: null } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : userId === "user_member" ? "member" : null),
    assignments: async () => [],
    birthDate: async (userId) => (userId === "user_member" ? "1990-01-01" : null),
    relationships: async () => [],
    policies: async () => [{ state: "default", guardianRequiredUnder: 18, chatLimited: true }],
    character: async (_tenantId, characterId) =>
      characterId === "char_marina" || characterId === "char_theo" ? { id: characterId, licenseId: "lic_a", name: characterId } : null,
    characters: async () => [],
    insertAudition: async () => undefined,
    audition: async (tenantId, auditionId) => (tenantId === "tenant_a" && auditionId === audition.id ? audition : null),
    insertApplication: async (_tenantId, application) => {
      applications.push(application);
    },
    applicationByUser: async (tenantId, auditionId, userId) =>
      tenantId === "tenant_a" ? applications.find((row) => row.auditionId === auditionId && row.userId === userId) ?? null : null,
    application: async (tenantId, applicationId) => (tenantId === "tenant_a" ? applications.find((row) => row.id === applicationId) ?? null : null),
    applications: async (tenantId) => (tenantId === "tenant_a" ? applications : []),
    markSeen: async () => undefined,
    insertNote: async (_tenantId, note) => {
      notes.push(note);
    },
    notes: async (tenantId, applicationId) => (tenantId === "tenant_a" ? notes.filter((note) => note.applicationId === applicationId) : []),
    insertCast: async () => undefined,
    casts: async () => [{ id: "cast_1", licenseId: "lic_a", name: "Opening", position: 0 }],
    cast: async (tenantId, castId) => (tenantId === "tenant_a" && castId === "cast_1" ? { id: "cast_1", licenseId: "lic_a", name: "Opening", position: 0 } : null),
    insertPlacement: async (_tenantId, placement) => {
      placements.push(placement);
    },
    placements: async () => placements,
    ensureCastAssignment: async () => undefined,
    profile: async () => ({ vocalRange: "", training: "", interests: "", media: [] }),
  };
  const actors = new Map<string, Actor>([
    ["wak_admin", { tenantId: "tenant_a", userId: "user_admin", email: null, method: "api-key" }],
    ["wak_member", { tenantId: "tenant_a", userId: "user_member", email: null, method: "api-key" }],
    ["wak_b", { tenantId: "tenant_b", userId: "user_b", email: null, method: "api-key" }],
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
    auditions: createAuditionService(repository, async () => false, { now: () => new Date("2026-12-09T12:00:00Z") }),
    schedule: { list: async () => null } as never,
    announcements: { send: async () => null } as never,
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
  });
  return { app, notes };
}

describe("audition api", () => {
  it("places a second character, rejects a video when it is closed, hides notes from the applicant, and hides the company from another producer", async () => {
    const { app, notes } = api();
    const headers = { "content-type": "application/json", "x-api-key": "wak_admin" };
    const first = await app.request("/api/v1/casts/cast_1/placements", {
      method: "POST",
      headers,
      body: JSON.stringify({ userId: "user_member", characterId: "char_marina", understudy: false }),
    });
    const second = await app.request("/api/v1/casts/cast_1/placements", {
      method: "POST",
      headers,
      body: JSON.stringify({ userId: "user_member", characterId: "char_theo", understudy: true }),
    });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const video = await app.request("/api/v1/auditions/audition_1/applications", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_member" },
      body: JSON.stringify({ answers: [{ questionId: "question_1", body: "Because" }], videoPathname: "tenants/tenant_a/video.mp4" }),
    });
    expect(video.status).toBe(400);
    const applied = await app.request("/api/v1/auditions/audition_1/applications", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_member" },
      body: JSON.stringify({ applicationId: "apply_1", answers: [{ questionId: "question_1", body: "Because" }] }),
    });
    expect(applied.status).toBe(201);
    notes.push({ id: "note_1", applicationId: "apply_1", authorUserId: "user_admin", body: "Private note" });
    const asApplicant = await app.request("/api/v1/auditions/audition_1/applications/apply_1", { headers: { "x-api-key": "wak_member" } });
    expect(asApplicant.status).toBe(200);
    expect(await asApplicant.text()).not.toContain("Private note");
    const asOutsider = await app.request("/api/v1/auditions/audition_1/applications/apply_1", { headers: { "x-api-key": "wak_b" } });
    expect(asOutsider.status).toBe(404);
  });
});
