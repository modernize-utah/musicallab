import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createVersionService, type Head, type VersionRepository } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const collaborator: Actor = { method: "session", userId: "user_collab", tenantId: PLATFORM_TENANT_ID, email: "collab@example.com" };
const voter: Actor = { method: "session", userId: "user_voter", tenantId: PLATFORM_TENANT_ID, email: "voter@example.com" };

function emptyHead(): Head {
  return {
    acts: [{ id: "act_1", title: "Act I", position: 0 }],
    scenes: [{ id: "scene_1", actId: "act_1", title: "Opening", position: 0 }],
    contents: [{ id: "content_1", sceneId: "scene_1", kind: "dialog", body: "[[character:char_ada]] hello", position: 0, songId: null }],
    songs: [],
    characters: [{ id: "char_ada", name: "Ada", description: "" }],
    ensembles: [],
    locations: [],
    credits: [],
    notes: [],
    assets: [{ id: "asset_logo", label: "main logo", tags: ["branding"], pathname: "tenants/tenant_musical_lab/lab-projects/proj_a/assets/asset_logo", contentType: "text/plain", size: 4, authorship: "human", uploadedBy: "user_owner" }],
    sceneCharacters: [],
    sceneEnsembles: [],
    sceneLocations: [],
    songCharacters: [],
    songEnsembles: [],
  };
}

function service() {
  const head = emptyHead();
  const stored: Array<{ version: { id: string; projectId: string; number: number; label: string }; head: Head; snapIds: string[] }> = [];
  let cited = false;
  const sceneRevisions: Array<{ id: string; sceneId: string; projectId: string; number: number; title: string; content: { title: string } }> = [];
  const repository: VersionRepository = {
    async capture(projectId, draft) {
      const number = stored.filter((row) => row.version.projectId === projectId).reduce((max, row) => Math.max(max, row.version.number), 0) + 1;
      const copy = structuredClone(head);
      const snapIds = [`snap_${draft.id}`];
      stored.push({ version: { id: draft.id, projectId, number, label: draft.label }, head: copy, snapIds });
      return { id: draft.id, number };
    },
    async list(projectId) {
      return stored.filter((row) => row.version.projectId === projectId).map((row) => ({ id: row.version.id, number: row.version.number, label: row.version.label }));
    },
    async read(versionId) {
      const row = stored.find((item) => item.version.id === versionId);
      return row ? { version: row.version, head: row.head } : null;
    },
    async isSnapshotId(id) {
      return stored.some((row) => row.snapIds.includes(id));
    },
    async sceneRevisions(sceneId) {
      return sceneRevisions.filter((row) => row.sceneId === sceneId).map((row) => ({ ...row, content: row.content as never }));
    },
    async songRevisions() {
      return [];
    },
    async addSceneRevision(revision) {
      sceneRevisions.push(revision);
    },
    async addSongRevision() {},
    async pathnameCited() {
      return cited;
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_collab", [{ projectId: "proj_a", role: "collaborator" }]],
    ["user_voter", [{ projectId: "proj_b", role: "voter" }]],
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
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  return {
    versions: createVersionService(
      repository,
      gate,
      async (userId) => roles.get(userId) ?? [],
      async (projectId, sceneId) => projectId === "proj_a" && sceneId === "scene_1",
      async () => false,
    ),
    head,
    stored,
    sceneRevisions,
    cite: () => {
      cited = true;
    },
    repository,
  };
}

describe("project versions", () => {
  it("numbers snapshots and keeps the names from the moment each one was taken", async () => {
    const { versions, head } = service();
    const first = await versions.snapshot(owner, "proj_a", {});
    head.characters[0]!.name = "Bea";
    const second = await versions.snapshot(owner, "proj_a", { label: "after rename" });
    expect(first).toEqual({ id: expect.stringMatching(/^ver_/), number: 1 });
    expect(second?.number).toBe(2);
    const older = await versions.getVersion(owner, "proj_a", first!.id);
    const newer = await versions.getVersion(owner, "proj_a", second!.id);
    expect(older?.acts[0]?.scenes[0]?.lines[0]?.rendered).toBe("Ada hello");
    expect(newer?.acts[0]?.scenes[0]?.lines[0]?.rendered).toBe("Bea hello");
    expect(newer?.characters).toEqual([{ sourceId: "char_ada", name: "Bea" }]);
  });

  it("refuses a collaborator snapshot and a voter from another project", async () => {
    const { versions } = service();
    await expect(versions.snapshot(collaborator, "proj_a", {})).rejects.toBeInstanceOf(TenantScopeError);
    expect(await versions.listVersions(collaborator, "proj_a")).toEqual({ canSnapshot: false, versions: [] });
    expect(await versions.listVersions(voter, "proj_a")).toBeNull();
  });

  it("rejects a change to a snapshot row and stores the previous scene as revision 1", async () => {
    const { versions, stored, sceneRevisions } = service();
    const snap = await versions.snapshot(owner, "proj_a", {});
    stored[0]?.snapIds.push("snap_frozen");
    await expect(versions.assertMutable("snap_frozen")).rejects.toBeInstanceOf(ValidationError);
    const before = { title: "Opening", lines: [], presence: { characterIds: [], ensembleIds: [], locationIds: [] } };
    const after = { ...before, title: "The dock" };
    await versions.recordScene("proj_a", "scene_1", before, after);
    await versions.recordScene("proj_a", "scene_1", after, after);
    expect(sceneRevisions.map((row) => row.number)).toEqual([1, 2]);
    expect(sceneRevisions[0]?.title).toBe("Opening");
    expect(sceneRevisions[1]?.title).toBe("The dock");
    expect(snap?.number).toBe(1);
  });
});
