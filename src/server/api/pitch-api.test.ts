import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createPitchService, type PitchRepository, type StoredPitch } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";
import type { ProjectService } from "@/server/projects/project-service";

function app() {
  const pitches: StoredPitch[] = [];
  const repository: PitchRepository = {
    async membership(userId) {
      if (userId === "user_author") return { role: "member" };
      return null;
    },
    async listOwned(userId) {
      return pitches.filter((pitch) => pitch.ownerUserId === userId);
    },
    async listAll() {
      return pitches;
    },
    async find(id) {
      return pitches.find((pitch) => pitch.id === id) ?? null;
    },
    async insert(pitch) {
      pitches.push(pitch);
    },
    async save(pitch) {
      const index = pitches.findIndex((item) => item.id === pitch.id);
      if (index >= 0) pitches[index] = pitch;
    },
    async addMaterial() {},
    async removeMaterial() {},
    async slugOwner(slug) {
      return pitches.find((pitch) => pitch.slug === slug)?.id ?? null;
    },
    async findBySlug(slug) {
      const pitch = pitches.find((item) => item.slug === slug && item.status === "published");
      if (!pitch?.slug) return null;
      return {
        status: pitch.status,
        title: pitch.title,
        premise: pitch.premise,
        outline: pitch.outline,
        storyline: pitch.storyline,
        slug: pitch.slug,
        authorName: "Ada",
        materials: [],
      };
    },
    async listPublished() {
      return pitches
        .filter((pitch) => pitch.status === "published" && pitch.slug)
        .map((pitch) => ({ title: pitch.title, slug: pitch.slug ?? "", authorName: "Ada" }));
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_author", { tenantId: PLATFORM_TENANT_ID, userId: "user_author", email: null, method: "session" }],
    ["wak_school", { tenantId: "tenant_school", userId: "user_other", email: null, method: "api-key" }],
  ]);
  return {
    pitches,
    api: createApi({
      authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
      notes: { list: async () => [], create: async () => { throw new Error("unused"); } } as NotesService,
      projects: { list: async () => [] } as unknown as ProjectService,
      casting: { listNeeds: async () => [] } as unknown as CastingService,
      platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as unknown as PlatformService,
      pitches: createPitchService(repository),
      ratings: { summary: async () => { throw new Error("unused"); } } as unknown as RatingService,
      decisions: { listQueue: async () => [] } as unknown as StaffDecisionService,
      labProjects: { list: async () => [] } as unknown as LabProjectService,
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
      announcements: { send: async () => null } as never,
      chat: { listChannels: async () => null } as never,
      tickets: { createOffer: async () => null } as never,
    }),
  };
}

describe("pitch API", () => {
  it("keeps a pitch inside the platform tenant", async () => {
    const { api, pitches } = app();
    const created = await api.request("http://localhost/api/v1/pitches", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_author" },
      body: JSON.stringify({ title: "The River Show" }),
    });
    expect(created.status).toBe(201);
    const { pitch } = (await created.json()) as { pitch: { id: string } };

    const stolen = await api.request(`http://localhost/api/v1/pitches/${pitch.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", "x-api-key": "wak_school" },
      body: JSON.stringify({ title: "Stolen" }),
    });
    expect(stolen.status).toBe(403);
    expect(pitches[0]?.title).toBe("The River Show");
    expect(pitches[0]?.tenantId).toBe(PLATFORM_TENANT_ID);
  });

  it("reads a published pitch with no key and hides a draft", async () => {
    const { api } = app();
    const created = await api.request("http://localhost/api/v1/pitches", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_author" },
      body: JSON.stringify({ title: "Public show" }),
    });
    const { pitch } = (await created.json()) as { pitch: { id: string } };
    const draft = await api.request("http://localhost/api/v1/pitches", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_author" },
      body: JSON.stringify({ title: "Hidden draft" }),
    });
    const hidden = (await draft.json()) as { pitch: { id: string } };

    await api.request(`http://localhost/api/v1/pitches/${pitch.id}/publish`, {
      method: "POST",
      headers: { "x-api-key": "wak_author" },
    });

    const published = await api.request("http://localhost/api/v1/pitches/published");
    expect(published.status).toBe(200);
    const body = (await published.json()) as { pitches: Array<{ title: string }> };
    expect(body.pitches.map((item) => item.title)).toEqual(["Public show"]);

    const privateRead = await api.request(`http://localhost/api/v1/pitches/${hidden.pitch.id}`);
    expect(privateRead.status).toBe(401);
  });
});
