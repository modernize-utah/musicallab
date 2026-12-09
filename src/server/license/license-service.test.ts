import type { Actor } from "@/server/auth/actor";
import { createLicenseService, type LicenseRecord, type LicenseRepository, type ListedShow } from "@/server/license/license-service";
import type { Head } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function actor(userId: string, tenantId: string | null = "tenant_musical_lab"): Actor {
  return { tenantId, userId, email: null, method: "session" };
}

function show(overrides: Partial<ListedShow> = {}): ListedShow {
  return {
    projectId: "proj_a",
    versionId: "ver_1",
    termsId: "terms_1",
    title: "Harbor",
    catalogStatus: "beta",
    kind: "beta",
    publicAvailable: true,
    ownerConfirmed: true,
    pmConfirmed: true,
    licensePriceCents: 0,
    maxProductions: 1,
    ...overrides,
  };
}

function snap(name: string): Head {
  return {
    acts: [{ id: "act_1", title: "Act 1", position: 1 }],
    scenes: [{ id: "scene_1", actId: "act_1", title: "Opening", position: 1 }],
    contents: [{ id: "line_1", sceneId: "scene_1", kind: "dialogue", body: "Hello [[character:char_1]]", position: 1, songId: null }],
    songs: [],
    characters: [{ id: "char_1", name, description: "" }],
    ensembles: [],
    locations: [],
    credits: [],
    notes: [],
    assets: [{ id: "asset_1", label: "Logo", tags: [], pathname: "tenants/platform/logo", contentType: "image/png", size: 4, authorship: "human", uploadedBy: "user_owner" }],
    sceneCharacters: [],
    sceneEnsembles: [],
    sceneLocations: [],
    songCharacters: [],
    songEnsembles: [],
  };
}

function harness(listed = show()) {
  const state = {
    show: listed,
    licenses: [] as LicenseRecord[],
    copied: new Map<string, Head>(),
    tenants: new Map<string, "platform" | "producer">([["tenant_musical_lab", "platform"], ["tenant_school", "producer"]]),
    members: new Map<string, string>([["tenant_school:user_owner", "owner"]]),
    active: new Map<string, string>(),
    headName: "Mary",
  };
  const repository: LicenseRepository = {
    async show() {
      return state.show;
    },
    async countLicenses(versionId) {
      return state.licenses.filter((row) => row.versionId === versionId && row.status !== "void").length;
    },
    async snap() {
      return snap("Marina");
    },
    async membership(tenantId, userId) {
      const role = state.members.get(`${tenantId}:${userId}`);
      return role ? { role } : null;
    },
    async tenantKind(tenantId) {
      return state.tenants.get(tenantId) ?? null;
    },
    async createProducer(input) {
      state.tenants.set(input.id, "producer");
      state.members.set(`${input.id}:${input.ownerId}`, "owner");
    },
    async setActiveTenant(userId, tenantId) {
      state.active.set(userId, tenantId);
    },
    async save(license, tree) {
      state.licenses.push(license);
      if (tree) state.copied.set(license.id, tree);
    },
    async license(id) {
      return state.licenses.find((row) => row.id === id) ?? null;
    },
    async licensesFor(producerTenantId) {
      return state.licenses.filter((row) => row.producerTenantId === producerTenantId);
    },
    async production(licenseId) {
      const tree = state.copied.get(licenseId);
      const license = state.licenses.find((row) => row.id === licenseId);
      if (!tree || !license) return null;
      return {
        licenseId,
        title: license.title,
        characters: tree.characters.map((row) => ({ sourceId: row.id, name: row.name })),
        acts: [],
        assets: tree.assets.map((asset) => ({ id: asset.id, pathname: asset.pathname, contentType: asset.contentType })),
      };
    },
    async markVoid(id) {
      state.licenses = state.licenses.map((row) => (row.id === id ? { ...row, status: "void" } : row));
    },
  };
  const service = createLicenseService(
    repository,
    async () => undefined,
    async (current) => current.userId === "user_staff",
  );
  return { service, state };
}

describe("producer licenses", () => {
  it("copies the snapshot name and refuses a later edit", async () => {
    const { service, state } = harness();
    const license = await service.accept(actor("user_buyer", null), { slug: "harbor", companyName: "Harbor High" });
    const script = await service.getProduction(actor("user_buyer", license?.producerTenantId), license!.id);
    expect(script?.characters.map((row) => row.name)).toEqual(["Marina"]);
    expect(state.headName).toBe("Mary");
    expect(state.copied.get(license!.id)?.characters[0]?.name).toBe("Marina");
    await expect(service.updateScene(actor("user_buyer", license?.producerTenantId), license!.id, "Changed")).rejects.toBeInstanceOf(ValidationError);
    expect(state.copied.get(license!.id)?.scenes[0]?.title).toBe("Opening");
  });

  it("blocks the license that would pass the beta maximum and does not copy it", async () => {
    const { service, state } = harness();
    await service.accept(actor("user_buyer", null), { slug: "harbor", companyName: "Harbor High" });
    await expect(service.accept(actor("user_second", null), { slug: "harbor", companyName: "Second High" })).rejects.toThrow(
      "This beta has reached its maximum number of productions",
    );
    expect(state.licenses).toHaveLength(1);
    expect(state.copied.size).toBe(1);
  });

  it("records a final fee without copying the script", async () => {
    const { service, state } = harness(show({ catalogStatus: "final", kind: "final", licensePriceCents: 2500, maxProductions: null }));
    const license = await service.accept(actor("user_buyer", null), { slug: "harbor", companyName: "Harbor High" });
    expect(license?.status).toBe("awaiting_payment");
    expect(license?.amountCents).toBe(2500);
    expect(state.copied.size).toBe(0);
    expect(await service.getProduction(actor("user_buyer", license?.producerTenantId), license!.id)).toBeNull();
  });

  it("hides a production from another producer and from a platform member", async () => {
    const { service, state } = harness();
    const license = await service.accept(actor("user_buyer", null), { slug: "harbor", companyName: "Harbor High" });
    state.tenants.set("tenant_other", "producer");
    state.members.set("tenant_other:user_other", "owner");
    expect(await service.getProduction(actor("user_other", "tenant_other"), license!.id)).toBeNull();
    expect(await service.getProduction(actor("user_member", "tenant_musical_lab"), license!.id)).toBeNull();
    const staffRead = await service.getProduction(actor("user_staff", "tenant_musical_lab"), license!.id);
    expect(staffRead?.characters[0]?.name).toBe("Marina");
    await service.voidLicense(actor("user_staff"), license!.id);
    expect(await service.getProduction(actor("user_staff"), license!.id)).toBeNull();
    expect(state.copied.size).toBe(1);
  });

  it("refuses a tenant the person does not belong to", async () => {
    const { service } = harness();
    await expect(service.switchTenant(actor("user_buyer"), "tenant_school")).rejects.toBeInstanceOf(TenantScopeError);
  });
});
