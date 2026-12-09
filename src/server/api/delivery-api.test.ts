import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import {
  createScriptDeliveryService,
  type DeliveredScene,
  type ScriptDeliveryRepository,
  type ScriptOrder,
} from "@/server/productions/script-delivery-service";

function scene(): DeliveredScene {
  return {
    id: "scene_open",
    title: "Opening",
    actTitle: "Act 1",
    previousId: null,
    nextId: null,
    locations: [],
    characters: ["Marina"],
    lines: ["Hello Marina"],
    notes: [],
    showTitle: "Harbor",
  };
}

function api(price = 1800) {
  const orders: ScriptOrder[] = [];
  const repository: ScriptDeliveryRepository = {
    async license(id) {
      if (id !== "lic_a") return null;
      return { id, producerTenantId: "tenant_a", status: "accepted", unitPriceCents: price, title: "Harbor" };
    },
    async membership(tenantId, userId) {
      if (tenantId === "tenant_a" && userId === "user_admin") return { role: "owner" };
      if (tenantId === "tenant_a" && userId === "user_member") return { role: "member" };
      if (tenantId === "tenant_b" && userId === "user_b") return { role: "owner" };
      return null;
    },
    async scenes() {
      return [scene()];
    },
    async orders() {
      return orders;
    },
    async insertOrder(_tenantId, order) {
      orders.push(order);
    },
    async markCancelled() {
      return undefined;
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_admin", { tenantId: "tenant_a", userId: "user_admin", email: null, method: "api-key" }],
    ["wak_member", { tenantId: "tenant_a", userId: "user_member", email: null, method: "api-key" }],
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
    licenses: { accept: async () => null } as never,
    deliveries: createScriptDeliveryService(repository, async () => false),
    people: { list: async () => null } as never,
    auditions: { publish: async () => null } as never,
    schedule: { list: async () => null } as never,
    announcements: { send: async () => null } as never,
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
  });
  return { app, orders };
}

describe("script delivery API", () => {
  it("lets a member read a scene and refuses their order", async () => {
    const { app, orders } = api();
    const scene = await app.request("http://localhost/api/v1/productions/lic_a/scenes/scene_open", {
      headers: { "x-api-key": "wak_member" },
    });
    expect(scene.status).toBe(200);
    const order = await app.request("http://localhost/api/v1/productions/lic_a/script-orders", {
      method: "POST",
      headers: { "x-api-key": "wak_member", "content-type": "application/json" },
      body: JSON.stringify({ quantity: 1, recipientName: "Ada", address: "1 Dock Street", unitPriceCents: 1 }),
    });
    expect(order.status).toBe(403);
    expect(orders).toHaveLength(0);
  });

  it("stores the terms price and hides the scene from another producer", async () => {
    const { app, orders } = api(1800);
    const created = await app.request("http://localhost/api/v1/productions/lic_a/script-orders", {
      method: "POST",
      headers: { "x-api-key": "wak_admin", "content-type": "application/json" },
      body: JSON.stringify({ quantity: 3, recipientName: "Harbor High", address: "1 Dock Street", unitPriceCents: 50 }),
    });
    expect(created.status).toBe(201);
    expect(orders[0]?.unitPriceCents).toBe(1800);
    expect(orders[0]?.vendor).toBeNull();
    const hidden = await app.request("http://localhost/api/v1/productions/lic_a/scenes/scene_open", {
      headers: { "x-api-key": "wak_b" },
    });
    expect(hidden.status).toBe(404);
  });
});
