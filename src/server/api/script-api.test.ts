import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";
import type { ProjectService } from "@/server/projects/project-service";
import { createScriptGate } from "@/server/script/access";
import { createCompanyService, type NamedRepository, type NamedRow } from "@/server/script/company-service";
import { createCreditService, type Credit, type CreditRepository } from "@/server/script/credit-service";
import { createScriptService, type ScriptRepository } from "@/server/script/script-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function named(): NamedRepository {
  const rows: NamedRow[] = [];
  return {
    async list(projectId) {
      return rows.filter((row) => row.projectId === projectId);
    },
    async find(id) {
      return rows.find((row) => row.id === id) ?? null;
    },
    async create(row) {
      rows.push(row);
    },
    async update(row) {
      const index = rows.findIndex((item) => item.id === row.id);
      if (index >= 0) rows[index] = row;
    },
    async remove(id) {
      const index = rows.findIndex((row) => row.id === id);
      if (index >= 0) rows.splice(index, 1);
    },
  };
}

function app() {
  const credits: Credit[] = [];
  const creditRepository: CreditRepository = {
    async list(projectId) {
      return credits.filter((credit) => credit.projectId === projectId);
    },
    async find(id) {
      return credits.find((credit) => credit.id === id) ?? null;
    },
    async create(credit) {
      credits.push(credit);
    },
    async update(credit) {
      const index = credits.findIndex((item) => item.id === credit.id);
      if (index >= 0) credits[index] = credit;
    },
    async remove(id) {
      const index = credits.findIndex((credit) => credit.id === id);
      if (index >= 0) credits.splice(index, 1);
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_voter", [{ projectId: "proj_a", role: "voter" }]],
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
  const actors = new Map<string, Actor>([
    ["wak_owner", { tenantId: PLATFORM_TENANT_ID, userId: "user_owner", email: "owner@example.com", method: "session" }],
    ["wak_voter", { tenantId: PLATFORM_TENANT_ID, userId: "user_voter", email: "voter@example.com", method: "session" }],
    ["wak_out", { tenantId: PLATFORM_TENANT_ID, userId: "user_out", email: "out@example.com", method: "session" }],
    ["wak_school", { tenantId: "tenant_school", userId: null, email: null, method: "api-key" }],
  ]);
  return createApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    notes: { list: async () => [] } as unknown as NotesService,
    projects: { list: async () => [] } as unknown as ProjectService,
    casting: { listNeeds: async () => [] } as unknown as CastingService,
    platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as never,
    pitches: { listPublished: async () => [] } as unknown as PitchService,
    ratings: { summary: async () => { throw new Error("unused"); } } as unknown as RatingService,
    decisions: { listQueue: async () => [] } as unknown as StaffDecisionService,
    labProjects: { list: async () => [] } as unknown as LabProjectService,
    credits: createCreditService(creditRepository, gate),
    company: createCompanyService({ characters: named(), ensembles: named(), locations: named() }, gate),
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

describe("script API", () => {
  it("lets a voter read characters and refuses their create", async () => {
    const api = app();
    const created = await api.request("http://localhost/api/v1/lab-projects/proj_a/characters", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({ name: "Ada" }),
    });
    expect(created.status).toBe(201);
    const read = await api.request("http://localhost/api/v1/lab-projects/proj_a/characters", { headers: { "x-api-key": "wak_voter" } });
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual({ characters: [expect.objectContaining({ name: "Ada" })] });
    const denied = await api.request("http://localhost/api/v1/lab-projects/proj_a/characters", {
      method: "POST",
      headers: { "x-api-key": "wak_voter", "content-type": "application/json" },
      body: JSON.stringify({ name: "Bea" }),
    });
    expect(denied.status).toBe(403);
  });

  it("returns 404 when the caller has no role", async () => {
    const api = app();
    const hidden = await api.request("http://localhost/api/v1/lab-projects/proj_a/characters", { headers: { "x-api-key": "wak_out" } });
    expect(hidden.status).toBe(404);
    const producer = await api.request("http://localhost/api/v1/lab-projects/proj_a/locations", { headers: { "x-api-key": "wak_school" } });
    expect(producer.status).toBe(404);
    expect(await producer.text()).not.toContain("tenant_musical_lab");
  });

  it("rejects a line that cites another project's character", async () => {
    const api = linesApi();
    const denied = await api.request("http://localhost/api/v1/lab-projects/proj_a/scenes/scene_open/contents", {
      method: "POST",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({ kind: "dialog", body: "[[character:char_other]] hello" }),
    });
    expect(denied.status).toBe(400);
    expect(await denied.json()).toEqual({ error: expect.stringMatching(/not in this project/) });
  });

  it("lets a commenter read a rendered scene and refuses a new line", async () => {
    const api = linesApi();
    const read = await api.request("http://localhost/api/v1/lab-projects/proj_a/scenes/scene_open/render", {
      headers: { "x-api-key": "wak_note" },
    });
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual(expect.objectContaining({ scene: expect.objectContaining({ title: "Opening" }) }));
    const denied = await api.request("http://localhost/api/v1/lab-projects/proj_a/scenes/scene_open/contents", {
      method: "POST",
      headers: { "x-api-key": "wak_note", "content-type": "application/json" },
      body: JSON.stringify({ kind: "dialog", body: "Hello" }),
    });
    expect(denied.status).toBe(403);
  });
});

function linesApi() {
  const scenes = [{ id: "scene_open", projectId: "proj_a", actId: "act_1", title: "Opening", position: 0 }];
  const repository = {
    async acts() {
      return [{ id: "act_1", projectId: "proj_a", title: "Act I", position: 0 }];
    },
    async act(id: string) {
      return id === "act_1" ? { id, projectId: "proj_a", title: "Act I", position: 0 } : null;
    },
    async scenes() {
      return scenes;
    },
    async scene(id: string) {
      return scenes.find((scene) => scene.id === id) ?? null;
    },
    async contents() {
      return [];
    },
    async characters(projectId: string) {
      return projectId === "proj_a" ? [{ id: "char_ada", name: "Ada" }] : [{ id: "char_other", name: "Other" }];
    },
    async ensembles() {
      return [];
    },
    async locations() {
      return [];
    },
    async presence() {
      return { characterIds: [], ensembleIds: [], locationIds: [] };
    },
    async createContent() {},
  } as unknown as ScriptRepository;
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "commenter" }>>([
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
  const actors = new Map<string, Actor>([
    ["wak_owner", { tenantId: PLATFORM_TENANT_ID, userId: "user_owner", email: "owner@example.com", method: "session" }],
    ["wak_note", { tenantId: PLATFORM_TENANT_ID, userId: "user_note", email: "note@example.com", method: "session" }],
  ]);
  return createApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    notes: { list: async () => [] } as unknown as NotesService,
    projects: { list: async () => [] } as unknown as ProjectService,
    casting: { listNeeds: async () => [] } as unknown as CastingService,
    platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as never,
    pitches: { listPublished: async () => [] } as unknown as PitchService,
    ratings: { summary: async () => { throw new Error("unused"); } } as unknown as RatingService,
    decisions: { listQueue: async () => [] } as unknown as StaffDecisionService,
    labProjects: { list: async () => [] } as unknown as LabProjectService,
    credits: { list: async () => [] } as never,
    company: { listCharacters: async () => [] } as never,
    script: createScriptService(repository, gate),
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
