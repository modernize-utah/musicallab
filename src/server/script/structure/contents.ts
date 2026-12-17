import { createId } from "@/server/ids";
import { ValidationError } from "@/server/tenancy/errors";
import { byPosition, kindOf, nextPosition, sameIds, type ScriptContext } from "@/server/script/structure/context";
import type { Content, ScriptService } from "@/server/script/structure/types";

type ContentOperations = Pick<
  ScriptService,
  "listContents" | "createContent" | "updateContent" | "deleteContent" | "reorderContents"
>;

export function contentOperations(context: ScriptContext): ContentOperations {
  const { repository, revisions, readable, writable, sceneInProject, touchScene, checkBody } = context;

  async function lineInProject(projectId: string, contentId: string) {
    const line = await repository.content(contentId);
    return line && line.projectId === projectId ? line : null;
  }

  return {
    async listContents(actor, projectId, sceneId) {
      if (!(await readable(actor, projectId))) return null;
      if (!(await sceneInProject(projectId, sceneId))) return null;
      return byPosition(await repository.contents(sceneId));
    },
    async createContent(actor, projectId, sceneId, input) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const body = input.body ?? "";
      await checkBody(projectId, body);
      const content: Content = {
        id: createId("content"),
        projectId,
        sceneId,
        kind: kindOf(input.kind),
        body,
        position: typeof input.position === "number" ? input.position : nextPosition(await repository.contents(sceneId)),
        songId: null,
      };
      await touchScene(projectId, scene, () => repository.createContent(content));
      return content;
    },
    async updateContent(actor, projectId, contentId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await lineInProject(projectId, contentId);
      if (!current) {
        await revisions?.assertMutable(contentId);
        return null;
      }
      const body = input.body ?? current.body;
      await checkBody(projectId, body);
      const next = { ...current, kind: kindOf(input.kind, current.kind), body, position: input.position ?? current.position };
      const scene = await repository.scene(current.sceneId);
      if (!scene) return null;
      await touchScene(projectId, scene, () => repository.updateContent(next));
      return next;
    },
    async deleteContent(actor, projectId, contentId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await lineInProject(projectId, contentId);
      if (!current) return null;
      const scene = await repository.scene(current.sceneId);
      if (!scene) return null;
      await touchScene(projectId, scene, () => repository.deleteContent(contentId));
      return current;
    },
    async reorderContents(actor, projectId, sceneId, ids) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const lines = await repository.contents(sceneId);
      if (!sameIds(ids, lines.map((line) => line.id))) {
        throw new ValidationError("Reorder must include every line");
      }
      await touchScene(projectId, scene, () => repository.reorderContents(sceneId, ids));
      return ids.map((id, position) => ({ ...lines.find((line) => line.id === id)!, position }));
    },
  };
}
