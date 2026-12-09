import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  return scriptRequest(async (actor) => {
    const rendered = await getScriptService().renderScene(actor, id, sceneId);
    return rendered ? Response.json(rendered) : null;
  });
}
