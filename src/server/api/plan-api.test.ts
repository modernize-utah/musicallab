import { TenantScopeError } from "@/lib/errors";
import type { PlanService } from "@/server/planning/plan-service";
import { DEFAULT_KEYS, TENANT_A } from "@/test/actors";
import { call, createTestApi } from "@/test/api";
import { fake, ownedBy } from "@/test/fakes";

const plan = { summary: "Spring show", needs: [], milestones: [] };

function setup() {
  const plans = fake<PlanService>("plans", {
    getPlan: ownedBy(TENANT_A, plan),
    addNeed: ownedBy(TENANT_A, { id: "need_1" }),
    deleteNeed: ownedBy(TENANT_A, { id: "need_1" }),
    setSkillProfile: jest.fn(async () => {
      throw new TenantScopeError("Only you can edit your skills");
    }),
  } as Partial<PlanService>);
  return { api: createTestApi({ plans }), plans };
}

describe("plan API", () => {
  it("returns the plan to its tenant and 404 to another tenant", async () => {
    const { api } = setup();

    expect(await (await call(api, "/lab-projects/project_1/plan", { key: "wak_a" })).json()).toEqual({ plan });
    expect((await call(api, "/lab-projects/project_1/plan", { key: "wak_b" })).status).toBe(404);
  });

  it("adds a need with a valid category and rejects an unknown one", async () => {
    const { api, plans } = setup();
    const need = { category: "design", title: "Choreographer", rateCents: 2500 };

    expect((await call(api, "/lab-projects/project_1/needs", { key: "wak_a", body: need })).status).toBe(201);
    expect(plans.addNeed).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "project_1", need);
    expect((await call(api, "/lab-projects/project_1/needs", { key: "wak_a", body: { category: "snacks" } })).status).toBe(400);
  });

  it("answers a delete with no content, and maps a forbidden skills edit to 403", async () => {
    const { api } = setup();

    const deleted = await call(api, "/lab-projects/project_1/needs/need_1", { key: "wak_a", method: "DELETE" });
    expect(deleted.status).toBe(204);
    expect((await call(api, "/lab-projects/project_1/needs/need_1", { key: "wak_b", method: "DELETE" })).status).toBe(404);

    const skills = await call(api, "/me/skills", { key: "wak_a", method: "PUT", body: { userId: "user_b", skills: ["lighting"] } });
    expect(skills.status).toBe(403);
    expect(await skills.json()).toEqual({ error: "Only you can edit your skills" });
  });
});
