import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createDemoPackageService, type DemoRepository, type DemoSnapshot } from "@/server/demo/demo-package-service";
import { demoAssetPath } from "@/server/files/demo-path";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError } from "@/server/tenancy/errors";

function api() {
  const state: DemoSnapshot = {
    project: { id: "proj_a", workflowPhase: "demo_creation", catalogStatus: "in_development" },
    songs: [{ id: "song_1", title: "Verse" }],
    needs: [],
    files: [],
    package: null,
  };
  const roles = new Map([
    ["user_owner", [{ projectId: "proj_a", role: "owner" as const }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" as const }]],
  ]);
  const repository: DemoRepository = {
    async read() {
      return state;
    },
    async saveFile(file, clearAcceptance) {
      const previous = state.files.find((item) => item.slot === file.slot && item.songId === file.songId && file.slot !== "notation");
      state.files = [...state.files.filter((item) => item !== previous), file];
      if (clearAcceptance && state.package) {
        state.package = { ...state.package, ownerAccepted: false, pmAccepted: false };
      }
      return previous?.pathname ?? null;
    },
    async writeFlags(_projectId, next) {
      state.package = { id: "demo_1", projectId: "proj_a", ownerAccepted: next.ownerAccepted, pmAccepted: next.pmAccepted };
      if (state.project) {
        state.project = { ...state.project, workflowPhase: next.workflowPhase, catalogStatus: next.catalogStatus };
      }
    },
  };
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" ? { id } : null;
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
    ["wak_owner", { tenantId: PLATFORM_TENANT_ID, userId: "user_owner", email: null, method: "session" }],
    ["wak_collab", { tenantId: PLATFORM_TENANT_ID, userId: "user_collab", email: null, method: "session" }],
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
    demos: createDemoPackageService(repository, gate, async (userId) => roles.get(userId) ?? [], async () => undefined),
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
  return { app, state };
}

function put(app: ReturnType<typeof api>["app"], key: string, body: unknown) {
  return app.request("http://localhost/api/v1/lab-projects/proj_a/demo-slots", {
    method: "PUT",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("demo package API", () => {
  it("rejects an AI demo backing track and stores an AI demo recording", async () => {
    const { app } = api();
    const backing = await put(app, "wak_owner", {
      slot: "backing_track",
      songId: "song_1",
      authorship: "ai_demo",
      pathname: demoAssetPath("proj_a", "asset_back"),
      label: "Band",
      contentType: "audio/mpeg",
    });
    expect(backing.status).toBe(400);
    const audio = await put(app, "wak_owner", {
      slot: "demo_audio",
      songId: "song_1",
      authorship: "ai_demo",
      pathname: demoAssetPath("proj_a", "asset_demo"),
      label: "Vocal",
      contentType: "audio/mpeg",
    });
    expect(audio.status).toBe(201);
  });

  it("refuses a collaborator and leaves the phase in demo creation after the owner accepts", async () => {
    const { app, state } = api();
    const refused = await app.request("http://localhost/api/v1/lab-projects/proj_a/demo-package/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_collab" },
    });
    expect(refused.status).toBe(403);
    const accepted = await app.request("http://localhost/api/v1/lab-projects/proj_a/demo-package/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_owner" },
    });
    expect(accepted.status).toBe(200);
    expect(state.project?.workflowPhase).toBe("demo_creation");
  });
});
