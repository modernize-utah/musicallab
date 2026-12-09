import type { Actor } from "@/server/auth/actor";
import {
  createCatalogService,
  type CatalogProject,
  type CatalogRepository,
  type CatalogVersion,
  type TermsRecord,
} from "@/server/catalog/catalog-service";
import { createScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function actor(userId: string): Actor {
  return { tenantId: "tenant_musical_lab", userId, email: null, method: "session" };
}

function project(overrides: Partial<CatalogProject> = {}): CatalogProject {
  return {
    id: "proj_a",
    slug: "harbor",
    title: "Harbor",
    catalogStatus: "beta",
    publicAvailable: true,
    premise: "A town learns a song.",
    ...overrides,
  };
}

function version(overrides: Partial<CatalogVersion> = {}): CatalogVersion {
  return { id: "ver_1", projectId: "proj_a", number: 1, label: "Beta 1", ...overrides };
}

function terms(overrides: Partial<TermsRecord> = {}): TermsRecord {
  return {
    id: "terms_1",
    projectId: "proj_a",
    versionId: "ver_1",
    kind: "beta",
    licensePriceCents: 0,
    restrictions: "Credit the authors.",
    minProductions: 1,
    maxProductions: 3,
    ownerConfirmed: true,
    pmConfirmed: true,
    ...overrides,
  };
}

function harness() {
  const state = {
    projects: [project()],
    versions: [version()],
    terms: [] as TermsRecord[],
  };
  const roles = new Map<string, Array<{ projectId: string; role: "owner" | "project_manager" | "collaborator" }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_pm", [{ projectId: "proj_a", role: "project_manager" }]],
    ["user_other", [{ projectId: "proj_b", role: "owner" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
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
      state.terms = state.terms.filter((item) => item.versionId !== row.versionId);
      state.terms.push(row);
    },
    async writeFlags(termsId, flags) {
      state.terms = state.terms.map((row) => (row.id === termsId ? { ...row, ...flags } : row));
    },
    async writePublic(projectId, publicAvailable) {
      state.projects = state.projects.map((row) => (row.id === projectId ? { ...row, publicAvailable } : row));
    },
    async catalog() {
      return { projects: state.projects, versions: state.versions, terms: state.terms };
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
  const service = createCatalogService(repository, gate, async (userId) => roles.get(userId) ?? []);
  return { service, state };
}

describe("catalog terms", () => {
  it("hides unconfirmed terms and in-development shows", async () => {
    const { service, state } = harness();
    state.projects.push(project({ id: "proj_dev", slug: "draft-show", title: "Draft", catalogStatus: "in_development", publicAvailable: true }));
    state.versions.push(version({ id: "ver_dev", projectId: "proj_dev", number: 1 }));
    state.terms.push(terms({ id: "terms_dev", projectId: "proj_dev", versionId: "ver_dev" }));
    state.terms.push(terms({ ownerConfirmed: false }));
    expect(await service.listCatalog()).toEqual([]);
    state.terms = state.terms.map((row) => (row.versionId === "ver_1" ? { ...row, ownerConfirmed: true, pmConfirmed: true } : row));
    expect((await service.listCatalog()).map((card) => card.slug)).toEqual(["harbor"]);
  });

  it("forces a beta price to 0 and clears confirmations when terms are replaced", async () => {
    const { service, state } = harness();
    const saved = await service.saveTerms(actor("user_owner"), "proj_a", "ver_1", {
      kind: "beta",
      licensePriceCents: 2500,
      restrictions: "Credit the authors.",
      minProductions: 1,
      maxProductions: 4,
    });
    expect(saved?.licensePriceCents).toBe(0);
    await service.confirmTerms(actor("user_owner"), "proj_a", saved!.id);
    const replaced = await service.saveTerms(actor("user_pm"), "proj_a", "ver_1", {
      kind: "beta",
      licensePriceCents: 900,
      restrictions: "No recording.",
      minProductions: 1,
      maxProductions: 2,
    });
    expect(replaced?.id).toBe(saved?.id);
    expect(replaced?.ownerConfirmed).toBe(false);
    expect(replaced?.pmConfirmed).toBe(false);
    expect(state.terms).toHaveLength(1);
  });

  it("rejects a maximum below the minimum and a final price that is missing", async () => {
    const { service } = harness();
    await expect(
      service.saveTerms(actor("user_owner"), "proj_a", "ver_1", {
        kind: "beta",
        restrictions: "Credit the authors.",
        minProductions: 3,
        maxProductions: 1,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      service.saveTerms(actor("user_owner"), "proj_a", "ver_1", { kind: "final", restrictions: "Credit the authors." }),
    ).rejects.toThrow("Name a license price in cents");
    const free = await service.saveTerms(actor("user_owner"), "proj_a", "ver_1", {
      kind: "final",
      licensePriceCents: 0,
      restrictions: "Credit the authors.",
      minProductions: 4,
      maxProductions: 9,
    });
    expect(free?.licensePriceCents).toBe(0);
    expect(free?.minProductions).toBeNull();
    expect(free?.maxProductions).toBeNull();
  });

  it("keeps a vetted show off the catalog when the public flag is on", async () => {
    const { service, state } = harness();
    state.projects[0] = project({ catalogStatus: "being_vetted", publicAvailable: true });
    state.terms.push(terms());
    await service.setPublic(actor("user_owner"), "proj_a", true);
    expect(await service.listCatalog()).toEqual([]);
    expect(await service.getCatalog("harbor")).toBeNull();
  });

  it("returns no desk for a person on another project", async () => {
    const { service } = harness();
    expect(await service.desk(actor("user_other"), "proj_a")).toBeNull();
    await expect(service.saveTerms(actor("user_collab"), "proj_a", "ver_1", { kind: "beta" })).rejects.toBeInstanceOf(TenantScopeError);
  });
});
