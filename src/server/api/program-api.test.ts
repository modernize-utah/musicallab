import { Hono } from "hono";
import { apiErrorHandler } from "@/server/api/hono-helpers";
import type { Actor } from "@/server/auth/actor";
import { registerProgramRoutes, registerPublicProgramRoutes } from "@/server/api/program-routes";
import { createProgramService, type ProgramRepository, type StoredProgram } from "@/server/productions/program-service";

const owner: Actor = { tenantId: "tenant_school", userId: "user_owner", email: "owner@example.com", method: "session" };
const castMember: Actor = { tenantId: "tenant_school", userId: "user_cast", email: "cast@example.com", method: "session" };
const other: Actor = { tenantId: "tenant_other", userId: "user_other", email: "other@example.com", method: "session" };

function appFor(actor: Actor) {
  const programs: StoredProgram[] = [];
  const repository: ProgramRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_school", status: "accepted", title: "Harbor" } : null),
    role: async (_tenantId, userId) => (userId === "user_owner" ? "owner" : "member"),
    assignments: async () => [{ userId: "user_cast", position: "cast" }],
    performances: async () => [],
    sponsors: async () => [{ name: "Harbor Bank", level: "Gold", position: 0, logoPathname: "" }],
    cast: async () => [{ characterName: "Marina", displayName: "Ada", understudy: false, castName: "Opening", userId: "user_ada", email: "planted@secret.test", phone: "555-0199" }],
    creators: async () => [],
    scenes: async () => [],
    displayName: async () => "Ada",
    program: async (_tenantId, licenseId) => programs.find((row) => row.licenseId === licenseId) ?? null,
    programByToken: async (token) => programs.find((row) => row.publicToken === token) ?? null,
    saveProgram: async (program) => {
      const index = programs.findIndex((row) => row.id === program.id);
      if (index >= 0) programs[index] = program;
      else programs.push(program);
    },
    addSponsor: async () => undefined,
    setSponsorLogo: async () => undefined,
  };
  let n = 0;
  const service = createProgramService(repository, { createId: (prefix) => `${prefix}_${++n}` });
  const app = new Hono<{ Variables: { actor: Actor } }>().basePath("/api/v1");
  app.onError(apiErrorHandler);
  registerPublicProgramRoutes(app, service);
  app.use("*", async (c, next) => {
    c.set("actor", actor);
    await next();
  });
  registerProgramRoutes(app, service);
  return app;
}

describe("program routes", () => {
  it("exports a character name and leaves out a planted email", async () => {
    const app = appFor(owner);
    const csv = await app.request("/api/v1/productions/lic_a/program-data?format=csv");
    const body = await csv.text();
    expect(csv.status).toBe(200);
    expect(body).toContain("Marina");
    expect(body).not.toContain("planted@secret.test");
  });

  it("refuses a cast member and still serves the public page", async () => {
    const admin = appFor(owner);
    const saved = await admin.request("/api/v1/productions/lic_a/program", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "live", font: "sans" }),
    });
    const token = ((await saved.json()) as { program: { publicToken: string } }).program.publicToken;
    const cast = appFor(castMember);
    const denied = await cast.request("/api/v1/productions/lic_a/program", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "live" }),
    });
    expect(denied.status).toBe(403);
    const pub = await admin.request(`/api/v1/programs/${token}`);
    expect(pub.status).toBe(200);
    const view = await pub.json();
    expect(JSON.stringify(view)).toContain("Ada");
    expect(JSON.stringify(view)).not.toContain("user_ada");
  });

  it("hides the export from another producer", async () => {
    const app = appFor(other);
    const response = await app.request("/api/v1/productions/lic_a/program-data");
    expect(response.status).toBe(404);
  });
});
