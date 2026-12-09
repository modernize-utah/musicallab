import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; actId: string }> }) {
  const { id, actId } = await context.params;
  return scriptRequest(async (actor) => {
    const scenes = await getScriptService().listScenes(actor, id, actId);
    return scenes ? Response.json({ scenes }) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string; actId: string }> }) {
  const { id, actId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { title?: string };
  return scriptRequest(async (actor) => {
    const scene = await getScriptService().createScene(actor, id, actId, body);
    return scene ? Response.json({ scene }, { status: 201 }) : null;
  });
}
