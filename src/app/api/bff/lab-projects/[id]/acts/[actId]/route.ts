import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; actId: string }> }) {
  const { id, actId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { title?: string };
  return scriptRequest(async (actor) => {
    const act = await getScriptService().updateAct(actor, id, actId, body);
    return act ? Response.json({ act }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; actId: string }> }) {
  const { id, actId } = await context.params;
  return scriptRequest(async (actor) => {
    const act = await getScriptService().deleteAct(actor, id, actId);
    return act ? new Response(null, { status: 204 }) : null;
  });
}
