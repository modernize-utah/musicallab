import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import { createPlatformService, type PlatformMembership, type PlatformRepository } from "@/server/platform/platform-service";
import type { PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { ProjectService } from "@/server/projects/project-service";

function app() {
  const memberships: PlatformMembership[] = [
    { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", role: "staff" },
  ];
  const repository: PlatformRepository = {
    async findMembership(tenantId, userId) {
      return memberships.find((row) => row.tenantId === tenantId && row.userId === userId) ?? null;
    },
    async createMembership(input) {
      memberships.push(input);
    },
    async setRole(tenantId, userId, role) {
      const row = memberships.find((item) => item.tenantId === tenantId && item.userId === userId);
      if (row) {
        row.role = role;
      }
    },
    async activeTenant() {
      return null;
    },
    async setActiveTenant() {},
    async tenantKind(tenantId) {
      if (tenantId === PLATFORM_TENANT_ID) {
        return "platform";
      }
      if (tenantId === "tenant_school") {
        return "producer";
      }
      return null;
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_platform", { tenantId: PLATFORM_TENANT_ID, userId: null, email: null, method: "api-key" }],
    ["wak_school", { tenantId: "tenant_school", userId: null, email: null, method: "api-key" }],
  ]);
  return createApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    notes: { list: async () => [], create: async () => { throw new Error("unused"); } } as NotesService,
    projects: { list: async () => [], listPublic: async () => [] } as unknown as ProjectService,
    casting: { listNeeds: async () => [] } as unknown as CastingService,
    platform: createPlatformService(repository),
    pitches: { listPublished: async () => [] } as unknown as PitchService,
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
  });
}

describe("platform API", () => {
  it("rejects a missing credential", async () => {
    const response = await app().request("http://localhost/api/v1/platform/me");
    expect(response.status).toBe(401);
  });

  it("hides platform memberships from a producer key and refuses staff grants", async () => {
    const api = app();
    const me = await api.request("http://localhost/api/v1/platform/me", {
      headers: { "x-api-key": "wak_school" },
    });
    await expect(me.json()).resolves.toEqual({ role: null, tenantKind: "producer" });

    const grant = await api.request("http://localhost/api/v1/platform/staff", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_school" },
      body: JSON.stringify({ userId: "user_member" }),
    });
    expect(grant.status).toBe(403);
  });

  it("lets a platform key grant staff", async () => {
    const response = await app().request("http://localhost/api/v1/platform/staff", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_platform" },
      body: JSON.stringify({ userId: "user_member" }),
    });
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ userId: "user_member" });
  });
});
