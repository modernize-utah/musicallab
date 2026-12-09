import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createCreditService, type Credit, type CreditRepository } from "@/server/script/credit-service";
import { TenantScopeError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const voter: Actor = { method: "session", userId: "user_voter", tenantId: PLATFORM_TENANT_ID, email: "voter@example.com" };

function service() {
  const credits: Credit[] = [];
  const repository: CreditRepository = {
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
  return { credits: createCreditService(repository, gate), rows: credits };
}

describe("credits", () => {
  it("lets the owner record more than one credit of the same kind", async () => {
    const { credits, rows } = service();
    const first = await credits.create(owner, "proj_a", { kind: "book", name: "Ada" });
    const second = await credits.create(owner, "proj_a", { kind: "book", name: "Grace" });
    expect(first?.kind).toBe("book");
    expect(second?.position).toBe(2);
    expect(rows).toHaveLength(2);
    expect(await credits.remove(owner, "proj_a", "credit_missing")).toBeNull();
  });

  it("lets a voter read and refuses their create", async () => {
    const { credits } = service();
    await credits.create(owner, "proj_a", { kind: "music", name: "Lin" });
    expect(await credits.list(voter, "proj_a")).toEqual([expect.objectContaining({ name: "Lin" })]);
    await expect(credits.create(voter, "proj_a", { kind: "lyrics", name: "Lin" })).rejects.toBeInstanceOf(TenantScopeError);
  });
});
