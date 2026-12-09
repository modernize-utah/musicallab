import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createBetaPackageService, type BetaRepository, type BetaSnapshot } from "@/server/beta/beta-package-service";
import { betaAssetPath } from "@/server/files/beta-path";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError } from "@/server/tenancy/errors";

function api() {
  const state: BetaSnapshot & { known: Map<string, string> } = {
    project: { id: "proj_a", workflowPhase: "beta_prep", catalogStatus: "in_development", publicAvailable: false },
    songs: [{ id: "song_1", title: "Verse" }],
    needs: [],
    files: [],
    package: null,
    known: new Map([[betaAssetPath("proj_a", "asset_old_demo"), "ai_demo"]]),
  };
  const roles = new Map([
    ["user_owner", [{ projectId: "proj_a", role: "owner" as const }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" as const }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" as const }]],
  ]);
  const repository: BetaRepository = {
    async read() {
      return {
        project: state.project,
        songs: state.songs,
        needs: state.needs,
        files: state.files,
        package: state.package,
      };
    },
    async authorshipFor(pathname) {
      return state.known.get(pathname) ?? null;
    },
    async saveFile(file, clearAcceptance) {
      const unique = file.slot !== "arrangement_notation" && file.slot !== "protected";
      const previous = unique ? state.files.find((item) => item.slot === file.slot && item.songId === file.songId) : undefined;
      state.files = [...state.files.filter((item) => item !== previous), file];
      if (clearAcceptance && state.package) {
        state.package = { ...state.package, ownerAccepted: false, pmAccepted: false };
      }
      return previous?.pathname ?? null;
    },
    async writeFlags(_projectId, next) {
      state.package = { id: "beta_1", projectId: "proj_a", ownerAccepted: next.ownerAccepted, pmAccepted: next.pmAccepted };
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
    ["wak_pm", { tenantId: PLATFORM_TENANT_ID, userId: "user_pm", email: null, method: "session" }],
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
    demos: { status: async () => null } as never,
    vetting: { status: async () => null } as never,
    betas: createBetaPackageService(repository, gate, async (userId) => roles.get(userId) ?? [], async () => undefined),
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
  return app.request("http://localhost/api/v1/lab-projects/proj_a/beta-slots", {
    method: "PUT",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function slot(name: string, songId: string | null, contentType: string) {
  return {
    slot: name,
    songId,
    authorship: "human",
    pathname: betaAssetPath("proj_a", `asset_${name}`),
    label: name,
    contentType,
  };
}

describe("beta package API", () => {
  it("rejects a reused AI demo pathname", async () => {
    const { app } = api();
    const reused = await put(app, "wak_owner", {
      slot: "example_track",
      songId: "song_1",
      authorship: "human",
      pathname: betaAssetPath("proj_a", "asset_old_demo"),
      label: "Old demo",
      contentType: "audio/mpeg",
    });
    expect(reused.status).toBe(400);
  });

  it("leaves the phase in beta prep after one acceptance and moves it when both roles accept a complete set", async () => {
    const { app, state } = api();
    for (const body of [
      slot("beta_book", null, "application/pdf"),
      slot("arrangement", "song_1", "application/pdf"),
      slot("rehearsal_score", "song_1", "application/pdf"),
      slot("example_track", "song_1", "audio/mpeg"),
      slot("beta_backing_track", "song_1", "audio/mpeg"),
    ]) {
      expect((await put(app, "wak_owner", body)).status).toBe(201);
    }
    const refused = await app.request("http://localhost/api/v1/lab-projects/proj_a/beta-package/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_collab" },
    });
    expect(refused.status).toBe(403);
    const ownerOnly = await app.request("http://localhost/api/v1/lab-projects/proj_a/beta-package/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_owner" },
    });
    expect(ownerOnly.status).toBe(200);
    expect(state.project?.workflowPhase).toBe("beta_prep");
    const finished = await app.request("http://localhost/api/v1/lab-projects/proj_a/beta-package/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_pm" },
    });
    expect(finished.status).toBe(200);
    expect(state.project?.workflowPhase).toBe("beta_production");
    expect(state.project?.catalogStatus).toBe("beta");
    expect(state.project?.publicAvailable).toBe(false);
  });
});
