import { createId } from "@/server/ids";
import { ValidationError } from "@/server/tenancy/errors";
import { byPosition, nextPosition, sameIds, titleOf, type ScriptContext } from "@/server/script/structure/context";
import type { Act, ScriptService } from "@/server/script/structure/types";

type ActOperations = Pick<ScriptService, "listActs" | "createAct" | "updateAct" | "deleteAct" | "reorderActs">;

export function actOperations({ repository, readable, writable }: ScriptContext): ActOperations {
  async function actInProject(projectId: string, actId: string) {
    const act = await repository.act(actId);
    return act && act.projectId === projectId ? act : null;
  }

  return {
    async listActs(actor, projectId) {
      if (!(await readable(actor, projectId))) return null;
      return byPosition(await repository.acts(projectId));
    },
    async createAct(actor, projectId, input) {
      if (!(await writable(actor, projectId))) return null;
      const act: Act = {
        id: createId("act"),
        projectId,
        title: titleOf(input.title),
        position: nextPosition(await repository.acts(projectId)),
      };
      await repository.createAct(act);
      return act;
    },
    async updateAct(actor, projectId, actId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await actInProject(projectId, actId);
      if (!current) return null;
      const next = { ...current, title: titleOf(input.title, current.title) };
      await repository.updateAct(next);
      return next;
    },
    async deleteAct(actor, projectId, actId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await actInProject(projectId, actId);
      if (!current) return null;
      if ((await repository.scenes(actId)).length > 0) {
        throw new ValidationError("Remove the scenes before deleting this act");
      }
      await repository.deleteAct(actId);
      return current;
    },
    async reorderActs(actor, projectId, ids) {
      if (!(await writable(actor, projectId))) return null;
      const acts = await repository.acts(projectId);
      if (!sameIds(ids, acts.map((act) => act.id))) {
        throw new ValidationError("Reorder must include every act");
      }
      await repository.reorderActs(projectId, ids);
      return ids.map((id, position) => ({ ...acts.find((act) => act.id === id)!, position }));
    },
  };
}
