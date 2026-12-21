import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createNotesService, type NotesRepository, type Note } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import type { PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";

function appFor(store: Map<string, Note[]>) {
  const repository: NotesRepository = {
    async list(tenantId) {
      return store.get(tenantId) ?? [];
    },
    async create(tenantId, input) {
      const note: Note = {
        id: `note_${(store.get(tenantId) ?? []).length + 1}`,
        tenantId,
        title: input.title,
        body: input.body,
        createdAt: "2026-11-24T00:00:00.000Z",
      };
      store.set(tenantId, [...(store.get(tenantId) ?? []), note]);
      return note;
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_acme", { tenantId: "tenant_acme", userId: null, email: null, method: "api-key" }],
    ["wak_beta", { tenantId: "tenant_beta", userId: null, email: null, method: "api-key" }],
  ]);
  const platform: PlatformService = {
    ensureMember: async () => ({ role: "member" }),
    grantStaff: async (_actor, userId) => ({ userId }),
    requireStaff: async () => {},
    isStaff: async () => false,
    isMember: async () => false,
    me: async () => ({ role: null, tenantKind: "producer" }),
  };
  const pitches: PitchService = {
    create: async () => {
      throw new Error("unused");
    },
    update: async () => {
      throw new Error("unused");
    },
    addMaterial: async () => {
      throw new Error("unused");
    },
    removeMaterial: async () => {
      throw new Error("unused");
    },
    publish: async () => {
      throw new Error("unused");
    },
    unpublish: async () => {
      throw new Error("unused");
    },
    get: async () => null,
    list: async () => [],
    getPublic: async () => null,
    readMaterialFile: async () => null,
    readPublicMaterialFile: async () => null,
    listPublished: async () => [],
  };
  const ratings = {
    rate: async () => {
      throw new Error("unused");
    },
    summary: async () => {
      throw new Error("unused");
    },
    presentation: async () => null,
    updateThresholds: async () => {
      throw new Error("unused");
    },
  } as unknown as RatingService;
  const decisions = { listQueue: async () => [] } as unknown as StaffDecisionService;
  const labProjects = { list: async () => [] } as unknown as LabProjectService;
  return createApi({
    notes: createNotesService(repository),
    platform,
    pitches,
    ratings,
    decisions,
    labProjects,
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
    seating: { createChart: async () => null, addSeats: async () => null, assignTicket: async () => null, checkIn: async () => null } as never,
    payments: { configured: () => false, startCheckout: async () => null, confirmAsStaff: async () => null } as never,
    programs: { exportData: async () => null, saveProgram: async () => null, rotateToken: async () => null, getPublic: async () => null, addSponsor: async () => null, qrTarget: async () => null } as never,
    release: { saveRequirements: async () => null, submitPacket: async () => null, enterPolish: async () => null, setMark: async () => null, confirmMarks: async () => null, release: async () => null } as never,
    authenticate: async (request) => {
      const key = request.headers.get("x-api-key");
      const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
      return actors.get(key ?? "") ?? actors.get(bearer ?? "") ?? null;
    },
  });
}

describe("external notes API", () => {
  it("rejects a request without a credential", async () => {
    const response = await appFor(new Map()).request("http://localhost/api/v1/notes");
    expect(response.status).toBe(401);
  });

  it("keeps notes inside the credential tenant", async () => {
    const store = new Map<string, Note[]>();
    const app = appFor(store);
    const created = await app.request("http://localhost/api/v1/notes", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": "wak_acme" },
      body: JSON.stringify({ title: "Acme note", body: "private" }),
    });
    expect(created.status).toBe(201);

    const other = await app.request("http://localhost/api/v1/notes", {
      headers: { "x-api-key": "wak_beta" },
    });
    await expect(other.json()).resolves.toEqual({ notes: [] });

    const own = await app.request("http://localhost/api/v1/notes", {
      headers: { "x-api-key": "wak_acme" },
    });
    const body = (await own.json()) as { notes: Note[] };
    expect(body.notes).toHaveLength(1);
    expect(body.notes[0]?.tenantId).toBe("tenant_acme");
  });

  it("returns 404 for a removed community project path", async () => {
    const response = await appFor(new Map()).request("http://localhost/api/v1/projects", {
      headers: { "x-api-key": "wak_acme" },
    });
    expect(response.status).toBe(404);
  });
});
