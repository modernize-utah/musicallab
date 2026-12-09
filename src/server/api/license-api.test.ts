import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import { createLicenseService, type LicenseRepository, type ListedShow } from "@/server/license/license-service";
import type { Head } from "@/server/script/version-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";

function show(): ListedShow {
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
  };
}

function tree(): Head {
  return {
    acts: [],
    scenes: [{ id: "scene_1", actId: "act_1", title: "Opening", position: 1 }],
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
}

function api(listed: ListedShow = show()) {
  const copied: string[] = [];
  const licenses: Array<{ id: string; producerTenantId: string; status: string; versionId: string }> = [];
  const repository: LicenseRepository = {
    async show() {
      return listed;
    },
    async countLicenses(versionId) {
      return licenses.filter((row) => row.versionId === versionId && row.status !== "void").length;
    },
    async snap() {
      return tree();
    },
    async membership(tenantId, userId) {
      if (tenantId === "tenant_a" && userId === "user_a") return { role: "owner" };
      if (tenantId === "tenant_b" && userId === "user_b") return { role: "owner" };
      return null;
    },
    async tenantKind(tenantId) {
      if (tenantId === "tenant_a" || tenantId === "tenant_b") return "producer";
      if (tenantId === PLATFORM_TENANT_ID) return "platform";
      return null;
    },
    async createProducer(input) {
      if (input.ownerId === "user_a") return;
    },
    async setActiveTenant() {
      return undefined;
    },
    async save(license, snap) {
      licenses.push(license);
      if (snap) copied.push(...snap.scenes.map((scene) => scene.id));
    },
    async license(id) {
      const row = licenses.find((item) => item.id === id);
      return row
        ? {
            ...row,
            projectId: "proj_a",
            versionId: "ver_1",
            termsId: "terms_1",
            acceptedBy: "user_a",
            amountCents: listed.licensePriceCents,
            status: row.status as "accepted",
            title: "Harbor",
            companyName: "Harbor High",
          }
        : null;
    },
    async licensesFor() {
      return [];
    },
    async production() {
      return copied.length ? { licenseId: licenses[0]?.id ?? "", title: "Harbor", characters: [], acts: [], assets: [] } : null;
    },
    async markVoid() {
      return undefined;
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_a", { tenantId: "tenant_a", userId: "user_a", email: null, method: "api-key" }],
    ["wak_b", { tenantId: "tenant_b", userId: "user_b", email: null, method: "api-key" }],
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
    catalogs: { listCatalog: async () => [] } as never,
    licenses: createLicenseService(repository, async () => undefined, async () => false),
    deliveries: { readScene: async () => null } as never,
    people: { list: async () => null } as never,
    auditions: { publish: async () => null } as never,
    schedule: { list: async () => null } as never,
    announcements: { send: async () => null } as never,
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
  });
  return { app, copied, licenses };
}

describe("license API", () => {
  it("refuses the license past the beta maximum and copies no extra scene", async () => {
    const { app, copied, licenses } = api();
    const first = await app.request("http://localhost/api/v1/catalog/harbor/licenses", {
      method: "POST",
      headers: { "x-api-key": "wak_a", "content-type": "application/json" },
      body: JSON.stringify({ companyName: "Harbor High", producerTenantId: "tenant_a" }),
    });
    expect(first.status).toBe(201);
    const created = (await first.json()) as { license: { id: string } };
    const hidden = await app.request(`http://localhost/api/v1/productions/${created.license.id}/script`, {
      headers: { "x-api-key": "wak_b" },
    });
    expect(hidden.status).toBe(404);
    const second = await app.request("http://localhost/api/v1/catalog/harbor/licenses", {
      method: "POST",
      headers: { "x-api-key": "wak_b", "content-type": "application/json" },
      body: JSON.stringify({ companyName: "Other High", producerTenantId: "tenant_b" }),
    });
    expect(second.status).toBe(400);
    expect(licenses).toHaveLength(1);
    expect(copied).toEqual(["scene_1"]);
  });

  it("leaves a priced final license unpaid and hides another producer's script", async () => {
    const { app } = api(showPaid());
    const created = await app.request("http://localhost/api/v1/catalog/harbor/licenses", {
      method: "POST",
      headers: { "x-api-key": "wak_a", "content-type": "application/json" },
      body: JSON.stringify({ companyName: "Harbor High", producerTenantId: "tenant_a" }),
    });
    expect(created.status).toBe(201);
    const body = (await created.json()) as { license: { id: string; status: string } };
    expect(body.license.status).toBe("awaiting_payment");
    const script = await app.request(`http://localhost/api/v1/productions/${body.license.id}/script`, {
      headers: { "x-api-key": "wak_b" },
    });
    expect(script.status).toBe(404);
  });
});

function showPaid(): ListedShow {
  return { ...show(), catalogStatus: "final", kind: "final", licensePriceCents: 1800, maxProductions: null };
}
