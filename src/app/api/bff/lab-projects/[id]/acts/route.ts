import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const acts = await getScriptService().listActs(actor, id);
    return acts ? Response.json({ acts }) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { title?: string };
  return scriptRequest(async (actor) => {
    const act = await getScriptService().createAct(actor, id, body);
    return act ? Response.json({ act }, { status: 201 }) : null;
  });
}
