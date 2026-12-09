import { getPlanService } from "@/server/composition";
import type { NeedInput } from "@/server/planning/plan-service";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; needId: string }> }) {
  const { id, needId } = await context.params;
  const body = (await request.json().catch(() => null)) as NeedInput | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const need = await getPlanService().updateNeed(actor, id, needId, body);
    return need ? Response.json({ need }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; needId: string }> }) {
  const { id, needId } = await context.params;
  return scriptRequest(async (actor) => {
    const need = await getPlanService().deleteNeed(actor, id, needId);
    return need ? new Response(null, { status: 204 }) : null;
  });
}
