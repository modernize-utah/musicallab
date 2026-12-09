import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createVersionService, type Head, type VersionRepository } from "@/server/script/version-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function app() {
  const head: Head = {
    acts: [{ id: "act_1", title: "Act I", position: 0 }],
    scenes: [{ id: "scene_1", actId: "act_1", title: "Opening", position: 0 }],
    contents: [],
    songs: [],
    characters: [],
    ensembles: [],
    locations: [],
    credits: [],
    notes: [],
    assets: [],
    sceneCharacters: [],
    sceneEnsembles: [],
    sceneLocations: [],
    songCharacters: [],
    songEnsembles: [],
  };
  const stored: Array<{ id: string; projectId: string; number: number; label: string }> = [];
  const repository: VersionRepository = {
    async capture(projectId, draft) {
      const number = stored.filter((row) => row.projectId === projectId).reduce((max, row) => Math.max(max, row.number), 0) + 1;
      stored.push({ id: draft.id, projectId, number, label: draft.label });
      return { id: draft.id, number };
    },
    async list(projectId) {
      return stored.filter((row) => row.projectId === projectId).map(({ id, number, label }) => ({ id, number, label }));
    },
    async read(versionId) {
      const version = stored.find((row) => row.id === versionId);
      return version ? { version, head } : null;
    },
    async isSnapshotId() {
      return false;
    },
    async sceneRevisions() {
      return [];
    },
    async songRevisions() {
      return [];
    },
    async addSceneRevision() {},
    async addSongRevision() {},
    async pathnameCited() {
      return false;
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
    ["user_voter", [{ projectId: "proj_b", role: "voter" }]],
  ]);
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" || id === "proj_b" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  const actors = new Map<string, Actor>([
    ["wak_owner", { tenantId: PLATFORM_TENANT_ID, userId: "user_owner", email: "owner@example.com", method: "session" }],
    ["wak_collab", { tenantId: PLATFORM_TENANT_ID, userId: "user_collab", email: "collab@example.com", method: "session" }],
    ["wak_voter", { tenantId: PLATFORM_TENANT_ID, userId: "user_voter", email: "voter@example.com", method: "session" }],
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
    versions: createVersionService(repository, gate, async (userId) => roles.get(userId) ?? [], async () => true, async () => true),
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

describe("version API", () => {
  it("lets a collaborator read versions and refuses a snapshot", async () => {
    const api = app();
    const denied = await api.request("http://localhost/api/v1/lab-projects/proj_a/versions", {
      method: "POST",
      headers: { "x-api-key": "wak_collab", "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(denied.status).toBe(403);
    const listed = await api.request("http://localhost/api/v1/lab-projects/proj_a/versions", { headers: { "x-api-key": "wak_collab" } });
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ canSnapshot: false, versions: [] });
  });

  it("numbers two snapshots and hides the project from a voter elsewhere", async () => {
    const api = app();
    const first = await api.request("http://localhost/api/v1/lab-projects/proj_a/versions", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    const second = await api.request("http://localhost/api/v1/lab-projects/proj_a/versions", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({ label: "second" }),
    });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect((await first.json()).version.number).toBe(1);
    expect((await second.json()).version.number).toBe(2);
    const hidden = await api.request("http://localhost/api/v1/lab-projects/proj_a/versions", { headers: { "x-api-key": "wak_voter" } });
    expect(hidden.status).toBe(404);
  });
});
