import { createId } from "@/server/ids";
import { ValidationError } from "@/server/tenancy/errors";
import { byPosition, nextPosition, titleOf, type ScriptContext } from "@/server/script/structure/context";
import type { Presence, Scene, ScriptService } from "@/server/script/structure/types";
import type { Actor } from "@/server/auth/actor";

type SceneOperations = Pick<
  ScriptService,
  | "listScenes"
  | "createScene"
  | "updateScene"
  | "deleteScene"
  | "setSceneCharacters"
  | "setSceneEnsembles"
  | "setSceneLocations"
  | "setPresence"
>;

export function sceneOperations(context: ScriptContext): SceneOperations {
  const { repository, revisions, readable, writable, sceneInProject, touchScene, checkedPresence } = context;

  async function actInProject(projectId: string, actId: string) {
    const act = await repository.act(actId);
    return act && act.projectId === projectId ? act : null;
  }

  /** Replaces the scene's presence with `change(current)`, after checking every id belongs to the project. */
  async function updatePresence(
    actor: Actor,
    projectId: string,
    sceneId: string,
    change: (current: Presence) => Presence | Promise<Presence>,
  ) {
    if (!(await writable(actor, projectId))) return null;
    const scene = await sceneInProject(projectId, sceneId);
    if (!scene) return null;
    const next = await checkedPresence(projectId, await change(await repository.presence(sceneId)));
    await touchScene(projectId, scene, () => repository.replacePresence(sceneId, projectId, next));
    return next;
  }

  return {
    async listScenes(actor, projectId, actId) {
      if (!(await readable(actor, projectId))) return null;
      if (!(await actInProject(projectId, actId))) return null;
      return byPosition(await repository.scenes(actId));
    },
    async createScene(actor, projectId, actId, input) {
      if (!(await writable(actor, projectId))) return null;
      if (!(await actInProject(projectId, actId))) {
        throw new ValidationError("That act is not in this project");
      }
      const scene: Scene = {
        id: createId("scene"),
        projectId,
        actId,
        title: titleOf(input.title),
        position: nextPosition(await repository.scenes(actId)),
      };
      await repository.createScene(scene);
      return scene;
    },
    async updateScene(actor, projectId, sceneId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await sceneInProject(projectId, sceneId);
      if (!current) {
        await revisions?.assertMutable(sceneId);
        return null;
      }
      const next = { ...current, title: titleOf(input.title, current.title) };
      await touchScene(projectId, current, () => repository.updateScene(next));
      return next;
    },
    async deleteScene(actor, projectId, sceneId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await sceneInProject(projectId, sceneId);
      if (!current) return null;
      if ((await repository.contents(sceneId)).length > 0) {
        throw new ValidationError("Remove the lines before deleting this scene");
      }
      await repository.deleteScene(sceneId);
      return current;
    },
    setSceneCharacters: (actor, projectId, sceneId, characterIds) =>
      updatePresence(actor, projectId, sceneId, (current) => ({ ...current, characterIds })),
    setSceneEnsembles: (actor, projectId, sceneId, ensembleIds) =>
      updatePresence(actor, projectId, sceneId, (current) => ({ ...current, ensembleIds })),
    setSceneLocations: (actor, projectId, sceneId, locationIds) =>
      updatePresence(actor, projectId, sceneId, (current) => ({ ...current, locationIds })),
    setPresence: (actor, projectId, sceneId, presence) => updatePresence(actor, projectId, sceneId, () => presence),
  };
}
