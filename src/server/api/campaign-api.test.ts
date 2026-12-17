import type { CampaignService } from "@/server/planning/campaign-service";
import { DEFAULT_KEYS, TENANT_A } from "@/test/actors";
import { call, createTestApi } from "@/test/api";
import { fake, ownedBy } from "@/test/fakes";

const campaign = { id: "campaign_1", projectId: "project_1", story: "A show", status: "draft" };

function setup() {
  const campaigns = fake<CampaignService>("campaigns", {
    getCampaign: ownedBy(TENANT_A, campaign),
    saveStory: ownedBy(TENANT_A, { ...campaign, story: "New" }),
    addPackage: ownedBy(TENANT_A, { id: "package_1", name: "Gold" }),
    publish: ownedBy(TENANT_A, { ...campaign, status: "published" }),
    getPublic: jest.fn(async (slug: string) => (slug === "the-show" ? campaign : null)),
  } as Partial<CampaignService>);
  return { api: createTestApi({ campaigns }), campaigns };
}

describe("campaign API", () => {
  it("reads and edits the campaign for the owning tenant only", async () => {
    const { api, campaigns } = setup();

    expect(await (await call(api, "/lab-projects/project_1/campaign", { key: "wak_a" })).json()).toEqual({ campaign });
    expect((await call(api, "/lab-projects/project_1/campaign", { key: "wak_b" })).status).toBe(404);

    const saved = await call(api, "/lab-projects/project_1/campaign", { key: "wak_a", method: "PUT", body: { story: "New" } });
    expect(saved.status).toBe(200);
    expect(campaigns.saveStory).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "project_1", "New");
    expect((await call(api, "/lab-projects/project_1/campaign", { key: "wak_b", method: "PUT", body: { story: "New" } })).status).toBe(404);
  });

  it("creates a package with cents and perks, and rejects a fractional price", async () => {
    const { api, campaigns } = setup();
    const body = { name: "Gold", priceCents: 5000, inventory: 10, perks: [{ type: "ticket", quantity: 2 }] };

    const created = await call(api, "/lab-projects/project_1/campaign/packages", { key: "wak_a", body });
    expect(created.status).toBe(201);
    expect(campaigns.addPackage).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "project_1", body);

    const fractional = await call(api, "/lab-projects/project_1/campaign/packages", { key: "wak_a", body: { ...body, priceCents: 49.5 } });
    expect(fractional.status).toBe(400);
  });

  it("serves the public campaign without a key but requires one to publish", async () => {
    const { api } = setup();

    expect((await call(api, "/campaigns/the-show")).status).toBe(200);
    expect((await call(api, "/campaigns/missing")).status).toBe(404);
    expect((await call(api, "/lab-projects/project_1/campaign/publish", { method: "POST" })).status).toBe(401);
  });
});
