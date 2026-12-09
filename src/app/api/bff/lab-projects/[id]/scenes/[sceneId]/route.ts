import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { title?: string };
  return scriptRequest(async (actor) => {
    const scene = await getScriptService().updateScene(actor, id, sceneId, body);
    return scene ? Response.json({ scene }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  return scriptRequest(async (actor) => {
    const scene = await getScriptService().deleteScene(actor, id, sceneId);
    return scene ? new Response(null, { status: 204 }) : null;
  });
}
