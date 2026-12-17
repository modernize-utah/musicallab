import type { Actor } from "@/server/auth/actor";
import { createReleaseService, type FeedbackPacket, type ReleaseRepository, type StoredMark } from "@/server/release/release-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { tenantId: "tenant_musical_lab", userId: "user_owner", email: "owner@example.com", method: "session" };
const manager: Actor = { tenantId: "tenant_musical_lab", userId: "user_manager", email: "pm@example.com", method: "session" };
const member: Actor = { tenantId: "tenant_musical_lab", userId: "user_member", email: "member@example.com", method: "session" };
const schoolA: Actor = { tenantId: "tenant_school", userId: "user_school", email: "school@example.com", method: "session" };
const schoolB: Actor = { tenantId: "tenant_other", userId: "user_other", email: "other@example.com", method: "session" };
const producer: Actor = { tenantId: "tenant_school", userId: "user_school", email: "school@example.com", method: "session" };

function memory() {
  const project = { id: "proj_a", tenantId: "tenant_musical_lab", workflowPhase: "beta_production", catalogStatus: "beta", publicAvailable: true };
  const scenes = [{ id: "scene_1", title: "Opening" }];
  const songs = [{ id: "song_1", title: "Verse" }];
  const prodSongs = [{ licenseId: "lic_a", title: "Verse" }];
  const packets: FeedbackPacket[] = [];
  const marks: StoredMark[] = [];
  let instructions = "";
  let flags = { ownerConfirmed: false, pmConfirmed: false };
  const versions: Array<{ id: string; number: number; label: string }> = [];
  const repository: ReleaseRepository = {
    project: async (id) => (id === project.id ? { ...project } : null),
    roles: async (userId) => {
      if (userId === "user_owner") return ["owner"];
      if (userId === "user_manager") return ["project_manager"];
      return [];
    },
    companyRole: async (tenantId, userId) => (tenantId === "tenant_school" && userId === "user_school" ? "owner" : tenantId === "tenant_other" ? "owner" : null),
    license: async (id) => {
      if (id === "lic_a") return { id, projectId: "proj_a", versionId: "ver_beta", producerTenantId: "tenant_school", status: "accepted" };
      if (id === "lic_b") return { id, projectId: "proj_a", versionId: "ver_beta", producerTenantId: "tenant_other", status: "accepted" };
      return null;
    },
    betaTerms: async (_projectId, versionId) => (versionId === "ver_beta" ? { versionId, kind: "beta", minProductions: 1 } : null),
    currentBetaTerms: async () => ({ versionId: "ver_beta", kind: "beta", minProductions: 1 }),
    copyOutline: async () => ({ scenes: [{ id: "scene_1", title: "Verse copy scene" }], songs: prodSongs.map((row) => ({ id: "song_1", title: row.title })) }),
    headOutline: async () => ({ scenes: scenes.map((row) => ({ ...row })), songs: songs.map((row) => ({ ...row })) }),
    requirements: async () => instructions,
    saveRequirements: async (_projectId, _tenantId, text) => {
      instructions = text;
    },
    packets: async () => packets.map((row) => ({ ...row, comments: { scenes: { ...row.comments.scenes }, songs: { ...row.comments.songs } } })),
    packetByLicense: async (licenseId) => packets.find((row) => row.licenseId === licenseId) ?? null,
    savePacket: async (packet) => {
      const index = packets.findIndex((row) => row.licenseId === packet.licenseId);
      const stored = { ...packet, comments: packet.comments };
      if (index >= 0) packets[index] = stored;
      else packets.push(stored);
    },
    packetCount: async (_projectId, versionId) => packets.filter(() => versionId === "ver_beta").length,
    setPhase: async (_projectId, phase) => {
      project.workflowPhase = phase.workflowPhase;
      project.catalogStatus = phase.catalogStatus;
    },
    marks: async () => marks.map((row) => ({ ...row })),
    saveMark: async (_projectId, _tenantId, mark) => {
      const index = marks.findIndex((row) => row.targetType === mark.targetType && row.targetId === mark.targetId);
      if (index >= 0) marks[index] = { ...mark };
      else marks.push({ ...mark });
    },
    confirmations: async () => ({ ...flags }),
    saveConfirmations: async (_projectId, _tenantId, next) => {
      flags = { ...next };
    },
  };
  const service = createReleaseService(repository, async (_actor, _projectId, label) => {
    const version = { id: `ver_${versions.length + 1}`, number: versions.length + 1, label };
    versions.push(version);
    return version;
  });
  return { service, project, scenes, songs, prodSongs, packets, versions, flags: () => flags };
}

describe("release", () => {
  it("blocks polish until enough packets are in", async () => {
    const { service, project } = memory();
    await expect(service.enterPolish(owner, "proj_a")).rejects.toThrow("More beta productions need to send feedback");
    expect(project.workflowPhase).toBe("beta_production");
    await service.submitPacket(schoolA, "lic_a", { overall: "The harbor number runs long." });
    const entered = await service.enterPolish(owner, "proj_a");
    expect(entered).toMatchObject({ workflowPhase: "polish", catalogStatus: "in_development", publicAvailable: true });
    expect(project.publicAvailable).toBe(true);
  });

  it("clears both confirmations when a mark changes", async () => {
    const { service, flags } = memory();
    await service.submitPacket(schoolA, "lic_a", { overall: "Ready." });
    await service.enterPolish(owner, "proj_a");
    await service.confirmMarks(owner, "proj_a");
    await service.confirmMarks(manager, "proj_a");
    expect(flags()).toEqual({ ownerConfirmed: true, pmConfirmed: true });
    await service.setMark(owner, "proj_a", { targetType: "song", targetId: "song_1", mark: "shorten", note: "Trim the verse" });
    expect(flags()).toEqual({ ownerConfirmed: false, pmConfirmed: false });
  });

  it("does not snapshot until both people confirm", async () => {
    const { service, versions, project } = memory();
    await service.submitPacket(schoolA, "lic_a", { overall: "Ready." });
    await service.enterPolish(owner, "proj_a");
    await service.confirmMarks(owner, "proj_a");
    await expect(service.release(owner, "proj_a")).rejects.toThrow("Both the owner and the project manager confirm the marks before release");
    expect(versions).toEqual([]);
    await service.confirmMarks(manager, "proj_a");
    const released = await service.release(manager, "proj_a");
    expect(released?.version.label).toBe("final");
    expect(released?.catalogStatus).toBe("final");
    expect(project.catalogStatus).toBe("final");
    expect(project.publicAvailable).toBe(true);
    expect(versions).toHaveLength(1);
  });

  it("leaves the licensed song title alone and does not delete a cut scene", async () => {
    const { service, scenes, songs, prodSongs } = memory();
    await service.submitPacket(schoolA, "lic_a", { overall: "Ready." });
    await service.enterPolish(owner, "proj_a");
    songs[0].title = "Verse revised";
    await service.setMark(owner, "proj_a", { targetType: "scene", targetId: "scene_1", mark: "cut" });
    expect(scenes.map((row) => row.id)).toEqual(["scene_1"]);
    const board = await service.polishBoard(owner, "proj_a");
    expect(board?.songs[0]?.title).toBe("Verse revised");
    expect(board?.scenes[0]?.mark).toBe("cut");
    expect(prodSongs).toEqual([{ licenseId: "lic_a", title: "Verse" }]);
    await service.confirmMarks(owner, "proj_a");
    await service.confirmMarks(manager, "proj_a");
    await service.release(owner, "proj_a");
    expect(prodSongs).toEqual([{ licenseId: "lic_a", title: "Verse" }]);
    expect((await service.packetForm(schoolA, "lic_a"))?.songs[0]?.title).toBe("Verse");
  });

  it("refuses a producer mark and hides another school's packet", async () => {
    const { service } = memory();
    await service.submitPacket(schoolA, "lic_a", { overall: "School A only." });
    await service.submitPacket(schoolB, "lic_b", { overall: "School B secret." });
    await service.enterPolish(owner, "proj_a");
    await expect(service.setMark(producer, "proj_a", { targetType: "song", targetId: "song_1", mark: "keep" })).rejects.toBeInstanceOf(TenantScopeError);
    expect(await service.listPackets(member, "proj_a")).toBeNull();
    const listed = await service.listPackets(owner, "proj_a");
    expect(listed?.map((row) => row.overall)).toEqual(["School A only.", "School B secret."]);
    const own = await service.packetForm(schoolA, "lic_a");
    expect(own?.overall).toBe("School A only.");
    expect(JSON.stringify(own)).not.toContain("School B secret.");
    expect(await service.packetForm(schoolA, "lic_b")).toBeNull();
  });

  it("requires an overall comment and keeps a second submit on the same packet", async () => {
    const { service, packets } = memory();
    await expect(service.submitPacket(schoolA, "lic_a", { overall: "  " })).rejects.toBeInstanceOf(ValidationError);
    await service.submitPacket(schoolA, "lic_a", { overall: "First." });
    await service.submitPacket(schoolA, "lic_a", { overall: "Second.", comments: { scenes: { scene_1: "Keep the dock." }, songs: {} } });
    expect(packets).toHaveLength(1);
    expect(packets[0]?.overall).toBe("Second.");
  });
});
