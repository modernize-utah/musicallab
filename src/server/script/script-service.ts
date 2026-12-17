import type { ScriptGate } from "@/server/script/access";
import { actOperations } from "@/server/script/structure/acts";
import { contentOperations } from "@/server/script/structure/contents";
import { scriptContext, type Revisions } from "@/server/script/structure/context";
import { renderOperations } from "@/server/script/structure/render";
import { sceneOperations } from "@/server/script/structure/scenes";
import type { ScriptRepository, ScriptService } from "@/server/script/structure/types";

export type {
  Act,
  Content,
  ContentKind,
  NamedRef,
  Presence,
  RenderedLine,
  Scene,
  ScriptRepository,
  ScriptService,
  ScriptTree,
} from "@/server/script/structure/types";

/** Acts, scenes, lines, and rendering for a lab project's script. */
export function createScriptService(repository: ScriptRepository, gate: ScriptGate, revisions?: Revisions): ScriptService {
  const context = scriptContext(repository, gate, revisions);
  return {
    ...actOperations(context),
    ...sceneOperations(context),
    ...contentOperations(context),
    ...renderOperations(context),
  };
}
