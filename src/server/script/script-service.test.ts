import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import {
  createScriptService,
  type Act,
  type Content,
  type NamedRef,
  type Presence,
  type Scene,
  type ScriptRepository,
} from "@/server/script/script-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const commenter: Actor = { method: "session", userId: "user_note", tenantId: PLATFORM_TENANT_ID, email: "note@example.com" };

function service() {
  const acts: Act[] = [];
  const scenes: Scene[] = [{ id: "scene_other", projectId: "proj_b", actId: "act_other", title: "Elsewhere", position: 0 }];
  const lines: Content[] = [];
  const notes: Array<{ targetType: string; targetId: string }> = [];
  const assets = [{ id: "asset_logo" }];
  const characters: NamedRef[] = [
    { id: "char_ada", name: "Ada" },
    { id: "char_other", name: "Other" },
  ];
  const presence = new Map<string, Presence>();
  acts.push({ id: "act_other", projectId: "proj_b", title: "Other act", position: 0 });
  const repository: ScriptRepository = {
    async acts(projectId) {
      return acts.filter((act) => act.projectId === projectId);
    },
    async act(id) {
      return acts.find((act) => act.id === id) ?? null;
    },
    async createAct(act) {
      acts.push(act);
    },
    async updateAct(act) {
      const index = acts.findIndex((row) => row.id === act.id);
      if (index >= 0) acts[index] = act;
    },
    async deleteAct(id) {
      const index = acts.findIndex((act) => act.id === id);
      if (index >= 0) acts.splice(index, 1);
    },
    async reorderActs(projectId, ids) {
      ids.forEach((id, position) => {
        const act = acts.find((row) => row.id === id && row.projectId === projectId);
        if (act) act.position = position;
      });
    },
    async scenes(actId) {
      return scenes.filter((scene) => scene.actId === actId);
    },
    async scene(id) {
      return scenes.find((scene) => scene.id === id) ?? null;
    },
    async createScene(scene) {
      scenes.push(scene);
    },
    async updateScene(scene) {
      const index = scenes.findIndex((row) => row.id === scene.id);
      if (index >= 0) scenes[index] = scene;
    },
    async deleteScene(id) {
      for (let index = notes.length - 1; index >= 0; index -= 1) {
        if (notes[index]?.targetType === "scene" && notes[index]?.targetId === id) notes.splice(index, 1);
      }
      const index = scenes.findIndex((scene) => scene.id === id);
      if (index >= 0) scenes.splice(index, 1);
    },
    async contents(sceneId) {
      return lines.filter((line) => line.sceneId === sceneId);
    },
    async content(id) {
      return lines.find((line) => line.id === id) ?? null;
    },
    async createContent(content) {
      lines.push(content);
    },
    async updateContent(content) {
      const index = lines.findIndex((line) => line.id === content.id);
      if (index >= 0) lines[index] = content;
    },
    async deleteContent(id) {
      const index = lines.findIndex((line) => line.id === id);
      if (index >= 0) lines.splice(index, 1);
    },
    async reorderContents(sceneId, ids) {
      ids.forEach((id, position) => {
        const line = lines.find((row) => row.id === id && row.sceneId === sceneId);
        if (line) line.position = position;
      });
    },
    async characters(projectId) {
      return projectId === "proj_a" ? characters.filter((row) => row.id === "char_ada") : characters.filter((row) => row.id === "char_other");
    },
    async ensembles() {
      return [{ id: "ens_town", name: "Townsfolk" }];
    },
    async locations(projectId) {
      return projectId === "proj_a" ? [{ id: "loc_harbor", name: "Harbor" }] : [];
    },
    async presence(sceneId) {
      return presence.get(sceneId) ?? { characterIds: [], ensembleIds: [], locationIds: [] };
    },
    async replacePresence(sceneId, _projectId, next) {
      presence.set(sceneId, next);
    },
    async scenesCitingCharacter(characterId) {
      const sceneIds = new Set(lines.filter((line) => line.body.includes(`[[character:${characterId}]]`)).map((line) => line.sceneId));
      return scenes.filter((scene) => sceneIds.has(scene.id)).map((scene) => scene.title);
    },
    async scenesCitingEnsemble() {
      return [];
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_note", [{ projectId: "proj_a", role: "commenter" }]],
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
  return { script: createScriptService(repository, gate), acts, scenes, lines, notes, assets, repository };
}

describe("acts, scenes, and content", () => {
  it("refuses a scene on an act from another project and a token for that project's character", async () => {
    const { script, scenes } = service();
    const before = scenes.length;
    await expect(script.createScene(owner, "proj_a", "act_other", { title: "Stolen" })).rejects.toBeInstanceOf(ValidationError);
    expect(scenes).toHaveLength(before);
    const act = await script.createAct(owner, "proj_a", { title: "Act I" });
    const scene = await script.createScene(owner, "proj_a", act!.id, { title: "Opening" });
    await expect(
      script.createContent(owner, "proj_a", scene!.id, { kind: "dialog", body: "[[character:char_other]] hello" }),
    ).rejects.toThrow(/not in this project/);
    expect(await script.listContents(owner, "proj_a", scene!.id)).toEqual([]);
  });

  it("persists act order and renders the current character name", async () => {
    const { script, acts } = service();
    const first = await script.createAct(owner, "proj_a", { title: "One" });
    const second = await script.createAct(owner, "proj_a", { title: "Two" });
    await script.reorderActs(owner, "proj_a", [second!.id, first!.id]);
    expect(acts.filter((act) => act.projectId === "proj_a").sort((left, right) => left.position - right.position).map((act) => act.title)).toEqual([
      "Two",
      "One",
    ]);
    const scene = await script.createScene(owner, "proj_a", first!.id, { title: "Opening" });
    const line = await script.createContent(owner, "proj_a", scene!.id, { kind: "dialog", body: "[[character:char_ada]] hello" });
    expect(line?.position).toBe(0);
    const rendered = await script.renderScene(owner, "proj_a", scene!.id);
    expect(rendered?.lines[0]?.rendered).toBe("Ada hello");
    expect(rendered?.lines[0]?.body).toBe("[[character:char_ada]] hello");
  });

  it("lets a commenter read the render and refuses their line", async () => {
    const { script } = service();
    const act = await script.createAct(owner, "proj_a", { title: "Act I" });
    const scene = await script.createScene(owner, "proj_a", act!.id, { title: "Opening" });
    expect(await script.renderScene(commenter, "proj_a", scene!.id)).toEqual(expect.objectContaining({ scene: expect.objectContaining({ title: "Opening" }) }));
    await expect(script.createContent(commenter, "proj_a", scene!.id, { kind: "dialog", body: "Hello" })).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("deletes notes on a scene and leaves project assets", async () => {
    const { script, notes, assets } = service();
    const act = await script.createAct(owner, "proj_a", { title: "Act I" });
    const scene = await script.createScene(owner, "proj_a", act!.id, { title: "Opening" });
    notes.push({ targetType: "scene", targetId: scene!.id });
    await script.createContent(owner, "proj_a", scene!.id, { kind: "dialog", body: "Hello" });
    await expect(script.deleteScene(owner, "proj_a", scene!.id)).rejects.toThrow(/lines/);
    expect(notes).toHaveLength(1);

    await script.deleteContent(owner, "proj_a", (await script.listContents(owner, "proj_a", scene!.id))![0]!.id);
    await script.deleteScene(owner, "proj_a", scene!.id);
    expect(notes).toEqual([]);
    expect(assets).toEqual([{ id: "asset_logo" }]);
  });

  it("refuses to delete an act that still has a scene", async () => {
    const { script } = service();
    const act = await script.createAct(owner, "proj_a", { title: "Act I" });
    await script.createScene(owner, "proj_a", act!.id, { title: "Opening" });
    await expect(script.deleteAct(owner, "proj_a", act!.id)).rejects.toThrow(/scenes/);
  });
});
