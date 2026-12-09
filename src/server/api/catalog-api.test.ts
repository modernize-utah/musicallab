import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createCatalogService, type CatalogRepository, type TermsRecord } from "@/server/catalog/catalog-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError } from "@/server/tenancy/errors";

function api() {
  const state = {
    projects: [
      {
        id: "proj_a",
        slug: "harbor",
        title: "Harbor",
        catalogStatus: "beta",
        publicAvailable: false,
        premise: "A town learns a song.",
      },
      {
        id: "proj_b",
        slug: "draft-show",
        title: "Draft show",
        catalogStatus: "in_development",
        publicAvailable: true,
        premise: "Still being written.",
      },
    ],
    versions: [
      { id: "ver_a", projectId: "proj_a", number: 1, label: "Beta 1" },
      { id: "ver_b", projectId: "proj_b", number: 1, label: "Working" },
    ],
    terms: [] as TermsRecord[],
  };
  const roles = new Map([
    ["user_owner", [{ projectId: "proj_a", role: "owner" as const }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" as const }]],
    ["user_other", [{ projectId: "proj_b", role: "owner" as const }]],
  ]);
  const repository: CatalogRepository = {
    async version(versionId) {
      return state.versions.find((row) => row.id === versionId) ?? null;
    },
    async project(projectId) {
      return state.projects.find((row) => row.id === projectId) ?? null;
    },
    async termsForVersion(versionId) {
      return state.terms.find((row) => row.versionId === versionId) ?? null;
    },
    async termsById(termsId) {
      return state.terms.find((row) => row.id === termsId) ?? null;
    },
    async versionsForProject(projectId) {
      return state.versions.filter((row) => row.projectId === projectId);
    },
    async termsForProject(projectId) {
      return state.terms.filter((row) => row.projectId === projectId);
    },
    async writeTerms(row) {
      state.terms = [...state.terms.filter((item) => item.versionId !== row.versionId), row];
    },
    async writeFlags(termsId, flags) {
      state.terms = state.terms.map((row) => (row.id === termsId ? { ...row, ...flags } : row));
    },
    async writePublic(projectId, publicAvailable) {
      state.projects = state.projects.map((row) => (row.id === projectId ? { ...row, publicAvailable } : row));
    },
    async catalog() {
      return state;
    },
  };
  const gate = createScriptGate(
    {
      async project(id) {
        return state.projects.some((row) => row.id === id) ? { id } : null;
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
    ["wak_other", { tenantId: "tenant_school", userId: "user_other", email: null, method: "api-key" }],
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
    catalogs: createCatalogService(repository, gate, async (userId) => roles.get(userId) ?? []),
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

describe("catalog API", () => {
  it("stores a beta price as 0 and leaves an in-development show off the catalog", async () => {
    const { app, state } = api();
    const saved = await app.request("http://localhost/api/v1/lab-projects/proj_a/versions/ver_a/terms", {
      method: "PUT",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({
        kind: "beta",
        licensePriceCents: 2500,
        restrictions: "Credit the authors.",
        minProductions: 1,
        maxProductions: 3,
      }),
    });
    expect(saved.status).toBe(200);
    const body = (await saved.json()) as { terms: TermsRecord };
    expect(body.terms.licensePriceCents).toBe(0);
    state.projects[1] = { ...state.projects[1], publicAvailable: true, catalogStatus: "in_development" };
    state.terms.push({
      ...body.terms,
      id: "terms_b",
      projectId: "proj_b",
      versionId: "ver_b",
      ownerConfirmed: true,
      pmConfirmed: true,
    });
    const catalog = await app.request("http://localhost/api/v1/catalog");
    expect(catalog.status).toBe(200);
    const listed = (await catalog.json()) as { shows: Array<{ slug: string; restrictions: string }> };
    expect(listed.shows).toEqual([]);
  });

  it("hides draft terms from another credential", async () => {
    const { app } = api();
    const saved = await app.request("http://localhost/api/v1/lab-projects/proj_a/versions/ver_a/terms", {
      method: "PUT",
      headers: { "x-api-key": "wak_owner", "content-type": "application/json" },
      body: JSON.stringify({
        kind: "beta",
        licensePriceCents: 400,
        restrictions: "Private draft limits",
        minProductions: 1,
        maxProductions: 2,
      }),
    });
    expect(saved.status).toBe(200);
    const other = await app.request("http://localhost/api/v1/lab-projects/proj_a/terms", {
      headers: { "x-api-key": "wak_other" },
    });
    expect(other.status).toBe(404);
    const catalog = await app.request("http://localhost/api/v1/catalog");
    const listed = (await catalog.json()) as { shows: Array<{ restrictions: string }> };
    expect(JSON.stringify(listed.shows)).not.toContain("Private draft limits");
  });
});
