import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { labAssetPath } from "@/server/files/lab-asset-path";
import { createScriptGate } from "@/server/script/access";
import { createAssetService, type AssetRepository } from "@/server/script/asset-service";
import { createNoteService, type LabNote, type NoteRepository } from "@/server/script/note-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function api() {
  const notes: LabNote[] = [];
  const noteRepository: NoteRepository = {
    async list(projectId) {
      return notes.filter((note) => note.projectId === projectId);
    },
    async find(id) {
      return notes.find((note) => note.id === id) ?? null;
    },
    async targetProject(targetType, targetId) {
      if (targetType === "character" && targetId === "char_ada") return "proj_a";
      if (targetType === "character" && targetId === "char_other") return "proj_b";
      return null;
    },
    async create(note) {
      notes.push(note);
    },
    async update() {},
    async remove() {},
    async deleteForTarget() {},
  };
  const assetRepository = {
    async list() {
      return [];
    },
    async find() {
      return null;
    },
    async create() {},
    async update() {},
    async remove() {},
    async pathnameCited() {
      return false;
    },
  } as AssetRepository;
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_note", [{ projectId: "proj_a", role: "commenter" }]],
  ]);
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
  const rolesFor = async (userId: string) => roles.get(userId) ?? [];
  const actors = new Map<string, Actor>([
    ["wak_owner", { tenantId: PLATFORM_TENANT_ID, userId: "user_owner", email: "owner@example.com", method: "session" }],
    ["wak_note", { tenantId: PLATFORM_TENANT_ID, userId: "user_note", email: "note@example.com", method: "session" }],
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
    labNotes: createNoteService(noteRepository, gate, rolesFor),
    labAssets: createAssetService(assetRepository, gate, rolesFor, async () => {}),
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

describe("notes and assets API", () => {
  it("rejects ai authorship and a character from another project", async () => {
    const app = api();
    const authorship = await app.request("http://localhost/api/v1/lab-projects/proj_a/assets", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({
        label: "main logo",
        pathname: labAssetPath("proj_a", "asset_logo"),
        authorship: "ai_demo",
      }),
    });
    expect(authorship.status).toBe(400);
    const other = await app.request("http://localhost/api/v1/lab-projects/proj_a/notes", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({ targetType: "character", targetId: "char_other", body: "Watch the door" }),
    });
    expect(other.status).toBe(400);
  });

  it("lets a commenter list notes and refuses a new one", async () => {
    const app = api();
    const created = await app.request("http://localhost/api/v1/lab-projects/proj_a/notes", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({ targetType: "character", targetId: "char_ada", body: "Keep the lights low" }),
    });
    expect(created.status).toBe(201);
    const listed = await app.request("http://localhost/api/v1/lab-projects/proj_a/notes", { headers: { "x-api-key": "wak_note" } });
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual(expect.objectContaining({ canWrite: false, notes: [expect.objectContaining({ body: "Keep the lights low" })] }));
    const denied = await app.request("http://localhost/api/v1/lab-projects/proj_a/notes", {
      method: "POST",
      headers: { "x-api-key": "wak_note", "content-type": "application/json" },
      body: JSON.stringify({ targetType: "character", targetId: "char_ada", body: "No" }),
    });
    expect(denied.status).toBe(403);
  });
});
