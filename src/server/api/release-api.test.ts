import { Hono } from "hono";
import { apiErrorHandler } from "@/server/api/hono-helpers";
import type { Actor } from "@/server/auth/actor";
import { registerReleaseRoutes } from "@/server/api/release-routes";
import { createReleaseService, type FeedbackPacket, type ReleaseRepository, type StoredMark } from "@/server/release/release-service";

const owner: Actor = { tenantId: "tenant_musical_lab", userId: "user_owner", email: "owner@example.com", method: "session" };
const manager: Actor = { tenantId: "tenant_musical_lab", userId: "user_manager", email: "pm@example.com", method: "session" };
const schoolA: Actor = { tenantId: "tenant_school", userId: "user_school", email: "school@example.com", method: "session" };
const schoolB: Actor = { tenantId: "tenant_other", userId: "user_other", email: "other@example.com", method: "session" };

function appFor() {
  let actor = owner;
  const project = { id: "proj_a", tenantId: "tenant_musical_lab", workflowPhase: "beta_production", catalogStatus: "beta", publicAvailable: true };
  const packets: FeedbackPacket[] = [];
  const marks: StoredMark[] = [];
  let flags = { ownerConfirmed: false, pmConfirmed: false };
  const versions: Array<{ label: string }> = [];
  const repository: ReleaseRepository = {
    project: async () => ({ ...project }),
    roles: async (userId) => (userId === "user_owner" ? ["owner"] : userId === "user_manager" ? ["project_manager"] : []),
    companyRole: async (tenantId) => (tenantId === "tenant_school" || tenantId === "tenant_other" ? "owner" : null),
    license: async (id) => {
      if (id === "lic_a") return { id, projectId: "proj_a", versionId: "ver_beta", producerTenantId: "tenant_school", status: "accepted" };
      if (id === "lic_b") return { id, projectId: "proj_a", versionId: "ver_beta", producerTenantId: "tenant_other", status: "accepted" };
      return null;
    },
    betaTerms: async (_projectId, versionId) => (versionId === "ver_beta" ? { versionId, kind: "beta", minProductions: 1 } : null),
    currentBetaTerms: async () => ({ versionId: "ver_beta", kind: "beta", minProductions: 1 }),
    copyOutline: async () => ({ scenes: [{ id: "scene_1", title: "Opening" }], songs: [{ id: "song_1", title: "Verse" }] }),
    headOutline: async () => ({ scenes: [{ id: "scene_1", title: "Opening" }], songs: [{ id: "song_1", title: "Verse" }] }),
    requirements: async () => "",
    saveRequirements: async () => undefined,
    packets: async () => packets,
    packetByLicense: async (licenseId) => packets.find((row) => row.licenseId === licenseId) ?? null,
    savePacket: async (packet) => {
      const index = packets.findIndex((row) => row.licenseId === packet.licenseId);
      if (index >= 0) packets[index] = packet;
      else packets.push(packet);
    },
    packetCount: async () => packets.length,
    setPhase: async (_projectId, phase) => {
      project.workflowPhase = phase.workflowPhase;
      project.catalogStatus = phase.catalogStatus;
    },
    marks: async () => marks,
    saveMark: async (_projectId, _tenantId, mark) => {
      marks.push(mark);
    },
    confirmations: async () => flags,
    saveConfirmations: async (_projectId, _tenantId, next) => {
      flags = next;
    },
  };
  const service = createReleaseService(repository, async (_actor, _projectId, label) => {
    versions.push({ label });
    return { id: "ver_final", number: 2, label };
  });
  const app = new Hono<{ Variables: { actor: Actor } }>().basePath("/api/v1");
  app.onError(apiErrorHandler);
  app.use("*", async (c, next) => {
    c.set("actor", actor);
    await next();
  });
  registerReleaseRoutes(app, service);
  return {
    app,
    project,
    versions,
    use(next: Actor) {
      actor = next;
    },
  };
}

describe("release routes", () => {
  it("keeps beta production when too few packets have arrived", async () => {
    const { app, project } = appFor();
    const response = await app.request("/api/v1/lab-projects/proj_a/enter-polish", { method: "POST" });
    expect(response.status).toBe(400);
    expect(project.workflowPhase).toBe("beta_production");
  });

  it("releases one final version only after both confirmations", async () => {
    const harness = appFor();
    harness.use(schoolA);
    const sent = await harness.app.request("/api/v1/productions/lic_a/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ overall: "School A only." }),
    });
    expect(sent.status).toBe(201);
    harness.use(schoolB);
    const hidden = await harness.app.request("/api/v1/productions/lic_a/feedback");
    expect(hidden.status).toBe(404);
    expect(await hidden.text()).not.toContain("School A only.");
    harness.use(owner);
    const listed = await harness.app.request("/api/v1/lab-projects/proj_a/feedback");
    expect(await listed.text()).toContain("School A only.");
    const polish = await harness.app.request("/api/v1/lab-projects/proj_a/enter-polish", { method: "POST" });
    expect(polish.status).toBe(200);
    const confirmed = await harness.app.request("/api/v1/lab-projects/proj_a/marks/confirm", { method: "POST" });
    expect(confirmed.status).toBe(200);
    const early = await harness.app.request("/api/v1/lab-projects/proj_a/release", { method: "POST" });
    expect(early.status).toBe(400);
    expect(harness.versions).toEqual([]);
    harness.use(manager);
    expect((await harness.app.request("/api/v1/lab-projects/proj_a/marks/confirm", { method: "POST" })).status).toBe(200);
    const released = await harness.app.request("/api/v1/lab-projects/proj_a/release", { method: "POST" });
    expect(released.status).toBe(200);
    const body = (await released.json()) as { release: { catalogStatus: string; version: { label: string } } };
    expect(body.release.catalogStatus).toBe("final");
    expect(body.release.version.label).toBe("final");
    expect(harness.versions).toEqual([{ label: "final" }]);
    expect(harness.project.catalogStatus).toBe("final");
  });
});
