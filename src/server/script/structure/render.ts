import { byPosition, namesOf, renderLines, type ScriptContext } from "@/server/script/structure/context";
import type { ScriptService } from "@/server/script/structure/types";

export function renderOperations({ repository, readable, sceneInProject }: ScriptContext): Pick<ScriptService, "renderScene" | "tree"> {
  return {
    async renderScene(actor, projectId, sceneId) {
      if (!(await readable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const [lines, characters, ensembles] = await Promise.all([
        repository.contents(sceneId),
        repository.characters(projectId),
        repository.ensembles(projectId),
      ]);
      return { scene, lines: renderLines(lines, namesOf(characters, ensembles)) };
    },
    async tree(actor, projectId) {
      const access = await readable(actor, projectId);
      if (!access) return null;
      const [acts, characters, ensembles, locations] = await Promise.all([
        repository.acts(projectId),
        repository.characters(projectId),
        repository.ensembles(projectId),
        repository.locations(projectId),
      ]);
      const names = namesOf(characters, ensembles);
      return {
        canWrite: access === "write",
        characters,
        ensembles,
        locations,
        acts: await Promise.all(
          byPosition(acts).map(async (act) => ({
            ...act,
            scenes: await Promise.all(
              byPosition(await repository.scenes(act.id)).map(async (scene) => ({
                ...scene,
                presence: await repository.presence(scene.id),
                lines: renderLines(await repository.contents(scene.id), names),
              })),
            ),
          })),
        ),
      };
    },
  };
}
