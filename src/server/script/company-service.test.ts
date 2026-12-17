import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createCompanyService, type NamedRepository, type NamedRow } from "@/server/script/company-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const collaborator: Actor = { method: "session", userId: "user_collab", tenantId: PLATFORM_TENANT_ID, email: "collab@example.com" };
const voter: Actor = { method: "session", userId: "user_voter", tenantId: PLATFORM_TENANT_ID, email: "voter@example.com" };
const staff: Actor = { method: "session", userId: "user_staff", tenantId: PLATFORM_TENANT_ID, email: "staff@example.com" };
const outsider: Actor = { method: "session", userId: "user_out", tenantId: PLATFORM_TENANT_ID, email: "out@example.com" };
const otherProject: Actor = { method: "session", userId: "user_other", tenantId: PLATFORM_TENANT_ID, email: "other@example.com" };
const producer: Actor = { method: "api-key", userId: null, tenantId: "tenant_school", email: null };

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

function service(scenes: string[] = []) {
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
    ["user_other", [{ projectId: "proj_b", role: "collaborator" }]],
    ["user_voter", [{ projectId: "proj_a", role: "voter" }]],
  ]);
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" || id === "proj_b" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async (actor) => {
      if (actor.userId !== "user_staff") {
        throw new TenantScopeError("staff required");
      }
    },
  );
  const characters = named();
  const company = createCompanyService(
    { characters, ensembles: named(), locations: named() },
    gate,
    { citations: [{ scenesCitingCharacter: async () => scenes, scenesCitingEnsemble: async () => [] }] },
  );
  return { company, characters };
}

describe("characters, ensembles, and locations", () => {
  it("lets a collaborator create a character and rejects a case-insensitive duplicate", async () => {
    const { company } = service();
    const created = await company.createCharacter(collaborator, "proj_a", { name: " Ada ", description: "" });
    expect(created?.id.startsWith("char_")).toBe(true);
    expect(created?.name).toBe("Ada");
    await expect(company.createCharacter(owner, "proj_a", { name: "ada" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("lets a character and an ensemble share a name", async () => {
    const { company } = service();
    await company.createCharacter(owner, "proj_a", { name: "Town" });
    const ensemble = await company.createEnsemble(owner, "proj_a", { name: "Town" });
    expect(ensemble?.id.startsWith("ens_")).toBe(true);
  });

  it("refuses a voter and a person with no role", async () => {
    const { company } = service();
    await expect(company.createCharacter(voter, "proj_a", { name: "Ada" })).rejects.toBeInstanceOf(TenantScopeError);
    expect(await company.listCharacters(voter, "proj_a")).toEqual([]);
    expect(await company.listCharacters(outsider, "proj_a")).toBeNull();
    expect(await company.listCharacters(collaborator, "proj_missing")).toBeNull();
  });

  it("hides a project from a collaborator on a different project and from a producer", async () => {
    const { company } = service();
    await company.createCharacter(collaborator, "proj_a", { name: "Ada" });
    expect(await company.listCharacters(otherProject, "proj_a")).toBeNull();
    expect(await company.createCharacter(otherProject, "proj_a", { name: "Bea" })).toBeNull();
    expect(await company.listCharacters(producer, "proj_a")).toBeNull();
  });

  it("lets staff write without a role row", async () => {
    const { company } = service();
    const created = await company.createLocation(staff, "proj_a", { name: "Harbor" });
    expect(created?.id.startsWith("loc_")).toBe(true);
    expect(await company.listLocations(staff, "proj_a")).toEqual([expect.objectContaining({ name: "Harbor" })]);
  });

  it("deletes a character until something else references it", async () => {
    const open = service();
    const created = await open.company.createCharacter(owner, "proj_a", { name: "Ada" });
    expect(await open.company.deleteCharacter(owner, "proj_a", created!.id)).toEqual(expect.objectContaining({ name: "Ada" }));
    expect(await open.characters.list("proj_a")).toEqual([]);

    const used = service(["Opening"]);
    const kept = await used.company.createCharacter(owner, "proj_a", { name: "Ada" });
    await expect(used.company.deleteCharacter(owner, "proj_a", kept!.id)).rejects.toThrow(/still used in Opening/);
    expect(await used.characters.list("proj_a")).toHaveLength(1);
  });
});
