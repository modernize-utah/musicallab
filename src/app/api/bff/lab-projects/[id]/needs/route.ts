import { getPlanService } from "@/server/composition";
import type { NeedInput } from "@/server/planning/plan-service";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as NeedInput | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const need = await getPlanService().addNeed(actor, id, body);
    return need ? Response.json({ need }, { status: 201 }) : null;
  });
}
