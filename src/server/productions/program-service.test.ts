import type { Actor } from "@/server/auth/actor";
import { assertProgramPath, createProgramService, toCsv, type ProgramRepository, type StoredProgram } from "@/server/productions/program-service";
import { TenantScopeError } from "@/server/tenancy/errors";

const owner: Actor = { tenantId: "tenant_school", userId: "user_owner", email: "owner@example.com", method: "session" };
const castMember: Actor = { tenantId: "tenant_school", userId: "user_cast", email: "cast@example.com", method: "session" };
const other: Actor = { tenantId: "tenant_other", userId: "user_other", email: "other@example.com", method: "session" };

function memory() {
  const programs: StoredProgram[] = [];
  const sponsors: Array<{ tenantId: string; licenseId: string; name: string; level: string; position: number; logoPathname: string }> = [
    { tenantId: "tenant_other", licenseId: "lic_b", name: "Other School Boosters", level: "Gold", position: 0, logoPathname: "" },
  ];
  const repository: ProgramRepository = {
    license: async (licenseId) => {
      if (licenseId === "lic_a") return { producerTenantId: "tenant_school", status: "accepted", title: "Harbor" };
      if (licenseId === "lic_b") return { producerTenantId: "tenant_other", status: "accepted", title: "Other" };
      return null;
    },
    role: async (_tenantId, userId) => (userId === "user_owner" ? "owner" : "member"),
    assignments: async (_tenantId, _licenseId) => [{ userId: "user_cast", position: "cast" }],
    performances: async () => [{ kind: "rehearsal", title: "Rehearsal", startsAt: "", endsAt: "", location: "" }, { kind: "opening", title: "Opening", startsAt: "2026-05-01T00:00:00.000Z", endsAt: "2026-05-01T02:00:00.000Z", location: "Hall" }],
    sponsors: async (tenantId, licenseId) => sponsors.filter((row) => row.tenantId === tenantId && row.licenseId === licenseId).map(({ name, level, position, logoPathname }) => ({ name, level, position, logoPathname })),
    cast: async () => [{ characterName: "Marina", displayName: "Ada", understudy: false, castName: "Opening", userId: "user_ada", email: "ada@secret.test", phone: "555-0100" }],
    creators: async () => [{ kind: "book", name: "Ada Writer", detail: "Book", position: 0, userId: "user_ada" }],
    scenes: async () => [{ title: "Dock", position: 0, songs: ["Tide"] }],
    displayName: async (userId) => (userId === "user_ada" ? "Ada" : "Cast member"),
    program: async (tenantId, licenseId) => programs.find((row) => row.tenantId === tenantId && row.licenseId === licenseId) ?? null,
    programByToken: async (token) => programs.find((row) => row.publicToken === token) ?? null,
    saveProgram: async (program) => {
      const index = programs.findIndex((row) => row.id === program.id);
      if (index >= 0) programs[index] = program;
      else programs.push(program);
    },
    addSponsor: async (tenantId, licenseId, sponsor) => {
      sponsors.push({ tenantId, licenseId, ...sponsor });
    },
    setSponsorLogo: async () => undefined,
  };
  let n = 0;
  const service = createProgramService(repository, { createId: (prefix) => `${prefix}_${++n}` });
  return { service, programs, sponsors };
}

describe("program", () => {
  it("omits email and phone from the export", async () => {
    const { service } = memory();
    const data = await service.exportData(owner, "lic_a");
    const csv = toCsv(data!);
    expect(csv).toContain("Marina");
    expect(csv).not.toContain("ada@secret.test");
    expect(csv).not.toContain("555-0100");
    expect(JSON.stringify(data)).not.toContain("user_ada");
    expect(data?.performances.map((row) => row.kind)).toEqual(["opening"]);
    expect(data?.cast[0]).toEqual({ characterName: "Marina", displayName: "Ada", understudy: false, castName: "Opening" });
  });

  it("returns display names and not user ids on the public page", async () => {
    const { service } = memory();
    const saved = await service.saveProgram(owner, "lic_a", { mode: "live", accent: "#123456", font: "sans" });
    const view = await service.getPublic(saved?.publicToken ?? "");
    expect(JSON.stringify(view)).toContain("Ada");
    expect(JSON.stringify(view)).not.toContain("user_ada");
    expect(JSON.stringify(view)).not.toContain("ada@secret.test");
    expect(view?.font).toBe("sans");
    expect(view?.scenes[0]).toEqual({ title: "Dock", songs: ["Tide"] });
  });

  it("rejects a font outside serif, sans, and mono", async () => {
    const { service } = memory();
    await expect(service.saveProgram(owner, "lic_a", { mode: "live", font: "comic" })).rejects.toThrow("Choose serif, sans, or mono");
  });

  it("normalizes the accent and rejects one that is unreadable on white", async () => {
    const { service } = memory();
    expect((await service.saveProgram(owner, "lic_a", { mode: "live", accent: "#7C3AED" }))?.accent).toBe("#7c3aed");
    await expect(service.saveProgram(owner, "lic_a", { mode: "live", accent: "#ffff00" })).rejects.toThrow("too light");
    await expect(service.saveProgram(owner, "lic_a", { mode: "live", accent: "purple" })).rejects.toThrow("hex color");
  });

  it("lets an uploaded program omit the accent", async () => {
    const { service } = memory();
    const saved = await service.saveProgram(owner, "lic_a", { mode: "upload" });
    expect(saved?.mode).toBe("upload");
    expect(saved?.accent).toBe("");
  });

  it("makes the old token miss after a rotation", async () => {
    const { service } = memory();
    const saved = await service.saveProgram(owner, "lic_a", { mode: "live", font: "serif" });
    const rotated = await service.rotateToken(owner, "lic_a");
    expect(await service.getPublic(saved?.publicToken ?? "")).toBeNull();
    expect(await service.getPublic(rotated?.publicToken ?? "")).not.toBeNull();
  });

  it("hides another producer's sponsors", async () => {
    const { service } = memory();
    const data = await service.exportData(owner, "lic_a");
    expect(data?.sponsors).toEqual([]);
    expect(JSON.stringify(data)).not.toContain("Other School Boosters");
    await expect(service.exportData(other, "lic_a")).resolves.toBeNull();
    await expect(service.saveProgram(castMember, "lic_a", { mode: "live" })).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("rejects a program file stored outside the production", () => {
    expect(() => assertProgramPath("tenant_school", "lic_a", "tenants/tenant_school/programs/lic_a/cover.png")).not.toThrow();
    expect(() => assertProgramPath("tenant_school", "lic_a", "tenants/tenant_other/programs/lic_a/cover.png")).toThrow(TenantScopeError);
    expect(() => assertProgramPath("tenant_school", "lic_a", "tenants/tenant_school/programs/lic_a/../secret.png")).toThrow(TenantScopeError);
  });
});
