import { getVersionService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  return scriptRequest(async (actor) => {
    const revisions = await getVersionService().listSceneRevisions(actor, id, sceneId);
    return revisions ? Response.json({ revisions }) : null;
  });
}
