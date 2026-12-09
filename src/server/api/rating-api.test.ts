import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { PitchService } from "@/server/pitches/pitch-service";
import { createRatingService, type RatingRepository, type StoredRating } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";
import type { ProjectService } from "@/server/projects/project-service";

function app() {
  const ratings: StoredRating[] = [];
  const repository: RatingRepository = {
    async membership(userId) {
      if (userId === "user_author" || userId === "user_a" || userId === "user_b") return { role: "member" };
      return null;
    },
    async pitch(id) {
      if (id !== "pitch_show") return null;
      return { id, tenantId: PLATFORM_TENANT_ID, ownerUserId: "user_author", status: "published" };
    },
    async pitchBySlug() {
      return null;
    },
    async scores(pitchId) {
      return ratings.filter((row) => row.pitchId === pitchId);
    },
    async save(rating) {
      const index = ratings.findIndex((row) => row.pitchId === rating.pitchId && row.userId === rating.userId);
      if (index >= 0) ratings[index] = rating;
      else ratings.push(rating);
    },
    async thresholds() {
      return { minRatings: 100, minAverage: 4 };
    },
    async saveThresholds() {},
  };
  const actors = new Map<string, Actor>([
    ["wak_a", { tenantId: PLATFORM_TENANT_ID, userId: "user_a", email: null, method: "session" }],
    ["wak_b", { tenantId: PLATFORM_TENANT_ID, userId: "user_b", email: null, method: "session" }],
    ["wak_author", { tenantId: PLATFORM_TENANT_ID, userId: "user_author", email: null, method: "session" }],
    ["wak_school", { tenantId: "tenant_school", userId: null, email: null, method: "api-key" }],
  ]);
  return createApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    notes: { list: async () => [] } as unknown as NotesService,
    projects: { list: async () => [], listPublic: async () => [] } as unknown as ProjectService,
    casting: { listNeeds: async () => [] } as unknown as CastingService,
    platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as unknown as PlatformService,
    pitches: { listPublished: async () => [] } as unknown as PitchService,
    ratings: createRatingService(repository),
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
  });
}

async function rate(api: ReturnType<typeof app>, key: string, score: number) {
  return api.request("http://localhost/api/v1/pitches/pitch_show/rating", {
    method: "PUT",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: JSON.stringify({ score }),
  });
}

describe("rating API", () => {
  it("counts two members once each, replaces a repeat score, and refuses the owner and a producer", async () => {
    const api = app();
    expect((await rate(api, "wak_a", 5)).status).toBe(200);
    expect((await rate(api, "wak_b", 3)).status).toBe(200);
    const first = await api.request("http://localhost/api/v1/pitches/pitch_show/rating-summary");
    expect(first.status).toBe(200);
    await expect(first.json()).resolves.toMatchObject({ summary: { count: 2, scoreSum: 8 } });

    expect((await rate(api, "wak_a", 1)).status).toBe(200);
    const replaced = await api.request("http://localhost/api/v1/pitches/pitch_show/rating-summary");
    await expect(replaced.json()).resolves.toMatchObject({ summary: { count: 2, scoreSum: 4 } });

    expect((await rate(api, "wak_author", 5)).status).toBe(400);
    expect((await rate(api, "wak_school", 5)).status).toBe(403);
  });
});
